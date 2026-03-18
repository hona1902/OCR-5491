import React, { useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType } from 'docx';
import { saveAs } from 'file-saver';
import { FileText, Upload, Loader2, FileDown, X, StopCircle } from 'lucide-react';

const parseTextToRuns = (text: string): TextRun[] => {
  const runs: TextRun[] = [];
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      runs.push(new TextRun({ text: part.slice(2, -2), bold: true }));
    } else if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      runs.push(new TextRun({ text: part.slice(1, -1), italics: true }));
    } else if (part.length > 0) {
      runs.push(new TextRun({ text: part }));
    }
  }
  return runs;
};

export default function PdfToWord() {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const handleStop = () => {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
      setStatus('Đã dừng xử lý. Kết quả một phần (nếu có) đang được tạo...');
    }
  };

  const onDrop = (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFiles(prev => [...prev, ...acceptedFiles]);
      setStatus('');
    }
  };

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
  });

  const handleConvert = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setProgress({ current: 0, total: files.length });

    const useVertex = localStorage.getItem('use_vertex') === 'true';
    const vertexApiUrl = localStorage.getItem('vertex_api_url');
    const vertexApiKey = localStorage.getItem('vertex_api_key');
    const vertexModel = localStorage.getItem('vertex_model');
    const vertexModel2 = localStorage.getItem('vertex_model_2') || '';
    const vertexModel3 = localStorage.getItem('vertex_model_3') || '';

    for (let fIndex = 0; fIndex < files.length; fIndex++) {
      const file = files[fIndex];
      setProgress({ current: fIndex + 1, total: files.length });
      setStatus(`Reading "${file.name}"...`);

      try {
        if (file.size > 15 * 1024 * 1024) {
          throw new Error(`File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Please upload a PDF smaller than 15MB.`);
        }

        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = error => reject(error);
        });

        setStatus(`Extracting text from "${file.name}"...`);
        
        let text = '';
        const promptText = 'Extract all the text and tables from this document. Preserve the structure, paragraphs, and headings as much as possible. For tables, strictly use Markdown table format (e.g., | Header | Header |). For bold text, use **bold**. For italic text, use *italic*. Do not add any conversational filler, just output the extracted content.';

        if (useVertex && vertexApiUrl && vertexApiKey && vertexModel) {
          const response = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              useVertex: true,
              vertexApiUrl,
              vertexApiKey,
              vertexModel,
              contents: {
                messages: [
                  {
                    role: 'user',
                    content: [
                      { type: 'text', text: promptText },
                      { type: 'image_url', image_url: { url: `data:application/pdf;base64,${base64Data}` } }
                    ]
                  }
                ]
              }
            })
          });

          if (!response.ok) {
            const errData = await response.json().catch(() => ({} as any));
            
            // Check if server signals chunked retry (multi-page PDF or recitation error)
            if (errData.retryChunked) {
              setStatus(`PDF có nhiều trang — chuyển sang xử lý từng trang "${file.name}"...`);
              
              // Use SSE endpoint for server-side chunked processing with real-time progress
              text = await new Promise<string>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhrRef.current = xhr; // store for stop button
                xhr.open('POST', '/api/generate-chunked');
                xhr.setRequestHeader('Content-Type', 'application/json');
                
                let resultText = '';
                let buffer = '';

                xhr.onprogress = () => {
                  buffer += xhr.responseText.substring(buffer.length);
                  const lines = buffer.split('\n');
                  
                  for (const line of lines) {
                    if (line.startsWith('event: progress')) continue;
                    if (line.startsWith('event: done')) continue;
                    if (line.startsWith('event: error')) continue;
                    if (line.startsWith('data: ')) {
                      try {
                        const data = JSON.parse(line.substring(6));
                        if (data.status) {
                          setStatus(data.status);
                        }
                        if (data.text) {
                          resultText = data.text;
                        }
                        if (data.error) {
                          reject(new Error(data.error));
                        }
                      } catch (e) { /* skip parse errors for partial chunks */ }
                    }
                  }
                };

                xhr.onload = () => {
                  xhrRef.current = null;
                  if (resultText) {
                    resolve(resultText);
                  } else {
                    reject(new Error('Không nhận được kết quả từ server'));
                  }
                };

                xhr.onabort = () => {
                  xhrRef.current = null;
                  // Resolve with partial text if available
                  if (resultText) {
                    resolve(resultText);
                  } else {
                    reject(new Error('Đã dừng bởi người dùng'));
                  }
                };

                xhr.onerror = () => { xhrRef.current = null; reject(new Error('Lỗi kết nối tới server')); };
                xhr.ontimeout = () => { xhrRef.current = null; reject(new Error('Request timed out')); };
                xhr.timeout = 0; // no timeout — server handles per-page timeouts

                xhr.send(JSON.stringify({
                  vertexApiUrl,
                  vertexApiKey,
                  vertexModel,
                  vertexModel2,
                  vertexModel3,
                  pdfBase64: base64Data,
                  promptText
                }));
              });
            } else {
              throw new Error(errData.error || `API Error ${response.status}`);
            }
          } else {
            const data = await response.json();
            text = data.text || '';
          }
        } else {
          const response = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'gemini-3.1-pro-preview',
              contents: {
                geminiContents: {
                  parts: [
                    {
                      inlineData: {
                        data: base64Data,
                        mimeType: 'application/pdf',
                      },
                    },
                    {
                      text: promptText,
                    },
                  ],
                }
              }
            })
          });
          
          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || `API Error ${response.status}`);
          }

          const data = await response.json();
          text = data.text || '';
        }
        
        setStatus(`Generating Word document for "${file.name}"...`);
        
        const lines = text.split('\n');
        const docChildren: any[] = [];
        let tableRows: string[][] = [];
        let inTable = false;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          
          // Check if line is a table row (contains '|' and at least one character)
          if (line.includes('|') && line.length > 1) {
            // Skip separator rows like |---|---|
            if (/^[|\-\s:]+$/.test(line)) {
              continue;
            }
            
            const cells = line.split('|').map(c => c.trim());
            // Remove empty first and last elements if the line started/ended with '|'
            if (cells.length > 0 && cells[0] === '') cells.shift();
            if (cells.length > 0 && cells[cells.length - 1] === '') cells.pop();
            
            if (cells.length > 0) {
              tableRows.push(cells);
              inTable = true;
              continue;
            }
          }
          
          // Not a table row
          if (inTable) {
            // End of table, create docx Table
            if (tableRows.length > 0) {
              const docxTable = new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: tableRows.map(row => {
                  return new TableRow({
                    children: row.map(cellText => {
                      return new TableCell({
                        children: [new Paragraph({ children: parseTextToRuns(cellText) })],
                      });
                    })
                  });
                })
              });
              docChildren.push(docxTable);
              docChildren.push(new Paragraph({ children: [] })); // Spacing after table
            }
            tableRows = [];
            inTable = false;
          }
          
          // Add regular paragraph
          if (line.length > 0) {
            docChildren.push(new Paragraph({ children: parseTextToRuns(line) }));
          } else {
            docChildren.push(new Paragraph({ children: [] }));
          }
        }

        // Handle case where table is at the very end
        if (inTable && tableRows.length > 0) {
          const docxTable = new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows.map(row => {
              return new TableRow({
                children: row.map(cellText => {
                  return new TableCell({
                    children: [new Paragraph({ children: parseTextToRuns(cellText) })],
                  });
                })
              });
            })
          });
          docChildren.push(docxTable);
        }

        const doc = new Document({
          sections: [
            {
              properties: {},
              children: docChildren,
            },
          ],
        });

        const blob = await Packer.toBlob(doc);
        saveAs(blob, `${file.name.replace('.pdf', '')}.docx`);
        
      } catch (error: any) {
        console.error(`Error processing ${file.name}:`, error);
        let errorMessage = `Error occurred while converting "${file.name}".`;
        
        if (error.message === 'Failed to fetch') {
          errorMessage = `Network error (Failed to fetch). This may be due to CORS (if using custom API), an ad-blocker, or the file being too large.`;
        } else if (error instanceof Error) {
          errorMessage = error.message;
        } else if (typeof error === 'string') {
          errorMessage = error;
        }
        
        setStatus(errorMessage);
        // Wait a moment so user sees the error before moving to next
        await new Promise(resolve => setTimeout(resolve, 4000));
      }
    }
    
    setStatus('All conversions complete!');
    setLoading(false);
    setProgress({ current: 0, total: 0 });
  };

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">PDF to Word Converter</h2>
        <p className="text-slate-500">Upload PDF documents to extract their text and convert them into editable Word documents.</p>
      </div>

      <div 
        {...getRootProps()} 
        className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center space-y-4">
          <div className="p-4 bg-indigo-100 text-indigo-600 rounded-full">
            <Upload className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-slate-700 font-medium">Drag & drop PDF files here, or click to select</p>
            <p className="text-slate-500 text-sm">You can select multiple .pdf files</p>
          </div>
        </div>
      </div>

      {files.length > 0 && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-medium text-slate-700">Selected Files ({files.length})</h3>
              {!loading && (
                <button onClick={() => setFiles([])} className="text-sm text-red-600 hover:text-red-700 font-medium transition-colors">
                  Clear All
                </button>
              )}
            </div>
            <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <FileText className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                    <span className="text-sm text-slate-700 truncate">{file.name}</span>
                    <span className="text-xs text-slate-400 flex-shrink-0">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                  </div>
                  {!loading && (
                    <button 
                      onClick={() => removeFile(index)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-center space-y-4 pt-4">
            <div className="flex items-center space-x-3">
              <button
                onClick={handleConvert}
                disabled={loading}
                className="flex items-center space-x-2 px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <FileDown className="w-5 h-5" />
                )}
                <span>{loading ? `Converting (${progress.current}/${progress.total})...` : 'Convert All to Word'}</span>
              </button>
              {loading && (
                <button
                  onClick={handleStop}
                  className="flex items-center space-x-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-medium rounded-xl transition-colors shadow-sm"
                  title="Dừng xử lý"
                >
                  <StopCircle className="w-5 h-5" />
                  <span>Dừng</span>
                </button>
              )}
            </div>
            
            {status && (
              <p className={`text-sm font-medium ${status.includes('Error') ? 'text-red-500' : 'text-slate-600'}`}>
                {status}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
