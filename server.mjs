import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');
const indexFile = path.join(distDir, 'index.html');

const app = express();
const port = Number(process.env.PORT) || 3000;

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

app.use((_req, res) => {
  if (fs.existsSync(indexFile)) {
    res.sendFile(indexFile);
    return;
  }
  res.status(500).send('Build output not found. Run "npm run build" before starting.');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`StrataMet server listening on http://0.0.0.0:${port}`);
});
