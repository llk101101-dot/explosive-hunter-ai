import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 10000;
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public'), { etag: true, maxAge: '5m' }));

app.get('/health', (_req, res) => res.json({ ok: true, app: 'EXPLOSIVE HUNTER AI' }));
app.get('/api/scan', async (_req, res) => {
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'مفتاح Massive API غير مضبوط في متغيرات البيئة على Render.' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const url = new URL('https://api.massive.com/v2/snapshot/locale/us/markets/stocks/tickers');
    url.searchParams.set('apiKey', apiKey);
    const upstream = await fetch(url, { signal: controller.signal, headers: { 'Accept': 'application/json' } });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = body?.error || body?.message || `Massive API returned HTTP ${upstream.status}`;
      return res.status(upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status).json({ error: `رفض مزود البيانات الطلب: ${message}` });
    }
    if (!Array.isArray(body.tickers)) return res.status(502).json({ error: 'استجابة مزود البيانات لا تحتوي على قائمة الأسهم المتوقعة.' });
    const tickers = body.tickers.filter(t => !t.error && t.day && t.prevDay);
    res.set('Cache-Control', 'no-store');
    return res.json({ status: body.status || 'OK', count: tickers.length, tickers, source: 'Massive' });
  } catch (err) {
    const message = err.name === 'AbortError' ? 'انتهت مهلة الاتصال بمزود البيانات.' : 'تعذر الاتصال بمزود البيانات.';
    return res.status(502).json({ error: message });
  } finally { clearTimeout(timeout); }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, '0.0.0.0', () => console.log(`EXPLOSIVE HUNTER AI listening on ${PORT}`));
