import React, { useState, useCallback } from 'react';
import { Save, Loader2 } from 'lucide-react';

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

export default function Settings() {
  const [apiUrl, setApiUrl] = useState(localStorage.getItem('vertex_api_url') || 'https://vertex-key.com/api/v1/chat/completions');
  const [apiKey, setApiKey] = useState(localStorage.getItem('vertex_api_key') || '');
  const [model, setModel] = useState(localStorage.getItem('vertex_model') || 'gpt-4o');
  const [model2, setModel2] = useState(localStorage.getItem('vertex_model_2') || '');
  const [model3, setModel3] = useState(localStorage.getItem('vertex_model_3') || '');
  const [useVertex, setUseVertex] = useState(localStorage.getItem('use_vertex') === 'true');

  // Per-model test states
  const [testStatus1, setTestStatus1] = useState<TestStatus>('idle');
  const [testStatus2, setTestStatus2] = useState<TestStatus>('idle');
  const [testStatus3, setTestStatus3] = useState<TestStatus>('idle');
  const [testError1, setTestError1] = useState('');
  const [testError2, setTestError2] = useState('');
  const [testError3, setTestError3] = useState('');

  const handleSave = () => {
    localStorage.setItem('vertex_api_url', apiUrl);
    localStorage.setItem('vertex_api_key', apiKey);
    localStorage.setItem('vertex_model', model);
    localStorage.setItem('vertex_model_2', model2);
    localStorage.setItem('vertex_model_3', model3);
    localStorage.setItem('use_vertex', useVertex.toString());
    alert('Settings saved successfully!');
  };

  const testModel = useCallback(async (
    modelName: string,
    setStatus: (s: TestStatus) => void,
    setError: (e: string) => void
  ) => {
    if (!modelName.trim()) return;
    setStatus('testing');
    setError('');
    try {
      const response = await fetch('/api/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vertexApiUrl: apiUrl, vertexApiKey: apiKey, modelName: modelName.trim() })
      });
      const data = await response.json();
      if (data.ok) {
        setStatus('success');
      } else {
        setStatus('error');
        setError(data.error || 'Lỗi không xác định');
      }
    } catch (err: any) {
      setStatus('error');
      setError(err.message || 'Lỗi kết nối');
    }
  }, [apiUrl, apiKey]);

  // Reset test statuses when API URL or key changes
  const resetTests = () => {
    setTestStatus1('idle'); setTestStatus2('idle'); setTestStatus3('idle');
    setTestError1(''); setTestError2(''); setTestError3('');
  };

  const testBtnClass = (status: TestStatus) => {
    const base = 'px-4 py-3 rounded-xl font-medium text-sm transition-all min-w-[80px] flex items-center justify-center gap-1.5';
    switch (status) {
      case 'testing': return `${base} bg-slate-300 text-slate-600 cursor-wait`;
      case 'success': return `${base} bg-emerald-500 text-white`;
      case 'error': return `${base} bg-red-500 text-white`;
      default: return `${base} bg-slate-200 hover:bg-slate-300 text-slate-700`;
    }
  };

  const testBtnLabel = (status: TestStatus) => {
    switch (status) {
      case 'testing': return <><Loader2 className="w-4 h-4 animate-spin" />Test</>;
      case 'success': return '✓ OK';
      case 'error': return '✗ Lỗi';
      default: return 'Test';
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">API Settings</h2>
        <p className="text-slate-500">Configure your custom Vertex/OpenAI-compatible API endpoint.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-lg font-medium text-slate-900">Use Custom API</h3>
            <p className="text-sm text-slate-500">Enable to use the custom endpoint instead of default Gemini.</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" checked={useVertex} onChange={(e) => setUseVertex(e.target.checked)} />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-100">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">API Endpoint URL</label>
            <input
              type="text"
              value={apiUrl}
              onChange={(e) => { setApiUrl(e.target.value); resetTests(); }}
              disabled={!useVertex}
              className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
              placeholder="https://vertex-key.com/api/v1/chat/completions"
            />
          </div>

          {/* Model 1 with Test button */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Model 1 (Primary)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={model}
                onChange={(e) => { setModel(e.target.value); setTestStatus1('idle'); setTestError1(''); }}
                disabled={!useVertex}
                className="flex-1 p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                placeholder="gpt-4o"
              />
              <button
                onClick={() => testModel(model, setTestStatus1, setTestError1)}
                disabled={!useVertex || !model.trim() || testStatus1 === 'testing'}
                className={testBtnClass(testStatus1)}
                title={testError1 || undefined}
              >
                {testBtnLabel(testStatus1)}
              </button>
            </div>
            {testError1 && <p className="text-xs text-red-500 mt-1">{testError1}</p>}
          </div>

          {/* Model 2 with Test button */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Model 2 (Fallback — dùng khi Model 1 bị recitation)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={model2}
                onChange={(e) => { setModel2(e.target.value); setTestStatus2('idle'); setTestError2(''); }}
                disabled={!useVertex}
                className="flex-1 p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                placeholder="gemini-2.5-pro (optional)"
              />
              <button
                onClick={() => testModel(model2, setTestStatus2, setTestError2)}
                disabled={!useVertex || !model2.trim() || testStatus2 === 'testing'}
                className={testBtnClass(testStatus2)}
                title={testError2 || undefined}
              >
                {testBtnLabel(testStatus2)}
              </button>
            </div>
            {testError2 && <p className="text-xs text-red-500 mt-1">{testError2}</p>}
          </div>

          {/* Model 3 with Test button */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Model 3 (Fallback — dùng khi Model 2 cũng bị lỗi)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={model3}
                onChange={(e) => { setModel3(e.target.value); setTestStatus3('idle'); setTestError3(''); }}
                disabled={!useVertex}
                className="flex-1 p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                placeholder="gemini-2.0-flash (optional)"
              />
              <button
                onClick={() => testModel(model3, setTestStatus3, setTestError3)}
                disabled={!useVertex || !model3.trim() || testStatus3 === 'testing'}
                className={testBtnClass(testStatus3)}
                title={testError3 || undefined}
              >
                {testBtnLabel(testStatus3)}
              </button>
            </div>
            {testError3 && <p className="text-xs text-red-500 mt-1">{testError3}</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => { setApiKey(e.target.value); resetTests(); }}
              disabled={!useVertex}
              className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
              placeholder="YOUR_API_KEY"
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          className="w-full flex justify-center items-center space-x-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors"
        >
          <Save className="w-5 h-5" />
          <span>Save Settings</span>
        </button>
      </div>
    </div>
  );
}
