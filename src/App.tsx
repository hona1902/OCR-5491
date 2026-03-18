/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FileText, Image as ImageIcon, ScanSearch, Settings as SettingsIcon } from 'lucide-react';
import PdfToWord from './components/PdfToWord';
import ImageEditor from './components/ImageEditor';
import ImageAnalyzer from './components/ImageAnalyzer';
import SettingsComponent from './components/Settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<'pdf' | 'edit' | 'analyze' | 'settings'>('pdf');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <div className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-4 flex flex-col">
        <div className="flex items-center space-x-2 px-2 py-4 mb-4">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <ScanSearch className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-slate-900">AI Tools</span>
        </div>

        <nav className="space-y-1 flex-1">
          <button
            onClick={() => setActiveTab('pdf')}
            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'pdf'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FileText className="w-5 h-5" />
            <span>PDF to Word</span>
          </button>

          <button
            onClick={() => setActiveTab('edit')}
            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'edit'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ImageIcon className="w-5 h-5" />
            <span>Image Editor</span>
          </button>

          <button
            onClick={() => setActiveTab('analyze')}
            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'analyze'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ScanSearch className="w-5 h-5" />
            <span>Image Analyzer</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'settings'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <SettingsIcon className="w-5 h-5" />
            <span>Settings</span>
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        <main className="p-4 md:p-8">
          {activeTab === 'pdf' && <PdfToWord />}
          {activeTab === 'edit' && <ImageEditor />}
          {activeTab === 'analyze' && <ImageAnalyzer />}
          {activeTab === 'settings' && <SettingsComponent />}
        </main>
      </div>
    </div>
  );
}

