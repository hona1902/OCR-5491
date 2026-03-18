import { fetch } from 'undici';
async function run() {
  const res = await fetch('http://localhost:3000/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemini-3.1-pro-preview',
      contents: { geminiContents: { parts: [{ text: 'Hello' }] } }
    })
  });
  console.log(await res.text());
}
run();
