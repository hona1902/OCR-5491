import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { ScanSearch, Upload, Loader2 } from 'lucide-react';
import Markdown from 'react-markdown';

export default function ImageAnalyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('Describe this image in detail.');
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);

  const onDrop = (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0];
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = () => setPreview(reader.result as string);
      reader.readAsDataURL(selectedFile);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    maxFiles: 1,
  });

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setResultText(null);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        try {
          const base64Data = (reader.result as string).split(',')[1];
          const mimeType = file.type;
          
          const useVertex = localStorage.getItem('use_vertex') === 'true';
          const vertexApiUrl = localStorage.getItem('vertex_api_url');
          const vertexApiKey = localStorage.getItem('vertex_api_key');
          const vertexModel = localStorage.getItem('vertex_model');

          let text = '';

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
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Data}` } }
                      ]
                    }
                  ]
                }
              })
            });

            if (!response.ok) {
              const errData = await response.json().catch(() => ({}));
              throw new Error(errData.error || `API Error ${response.status}`);
            }

            const data = await response.json();
            text = data.text || '';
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
                          mimeType: mimeType,
                        },
                      },
                      {
                        text: prompt,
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

          setResultText(text || 'No description generated.');
          setLoading(false);
        } catch (error) {
          console.error('Error in onload:', error);
          alert('An error occurred while analyzing the image.');
          setLoading(false);
        }
      };
      reader.onerror = () => {
        alert('Failed to read file.');
        setLoading(false);
      }
    } catch (error) {
      console.error(error);
      alert('An error occurred while analyzing the image.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Image Analyzer</h2>
        <p className="text-slate-500">Upload a photo and let Gemini 3.1 Pro analyze it for you.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div 
            {...getRootProps()} 
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center space-y-4">
              <div className="p-4 bg-indigo-100 text-indigo-600 rounded-full">
                <Upload className="w-8 h-8" />
              </div>
              {file ? (
                <div className="text-slate-700 font-medium">
                  Selected: {file.name}
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-slate-700 font-medium">Drag & drop an image here</p>
                  <p className="text-slate-500 text-sm">Supports PNG, JPG, WEBP</p>
                </div>
              )}
            </div>
          </div>

          {preview && (
            <div className="space-y-4">
              <div className="aspect-square w-full relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img src={preview} alt="Original" className="w-full h-full object-contain" />
              </div>
              
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Analysis Prompt (Optional)</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Describe this image in detail..."
                  className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none h-24"
                />
              </div>

              <button
                onClick={handleAnalyze}
                disabled={loading || !file}
                className="w-full flex justify-center items-center space-x-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ScanSearch className="w-5 h-5" />
                )}
                <span>{loading ? 'Analyzing...' : 'Analyze Image'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="h-full min-h-[400px] border-2 border-slate-200 rounded-2xl bg-white flex flex-col p-6 overflow-y-auto relative shadow-sm">
            {resultText ? (
              <div className="prose prose-slate prose-sm max-w-none">
                <Markdown>{resultText}</Markdown>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                <ScanSearch className="w-12 h-12 opacity-50" />
                <p>Analysis result will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
