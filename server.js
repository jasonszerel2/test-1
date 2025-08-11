import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cors());
app.use(morgan('tiny'));

const VIDEOS_DIR = path.join(process.cwd(), 'videos');
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

// simple in-memory job store
const jobs = {};

app.get('/health', (req, res) => {
  res.json({ ok: true, ffmpeg: !!process.env.FFMPEG || 'system', now: new Date().toISOString() });
});

// serve generated videos
app.use('/videos', express.static(VIDEOS_DIR, { maxAge: '1d' }));

app.post('/api/generate-video', async (req, res) => {
  const { task = 'Quick how-to', lengthSec = 30, ratio = '9:16' } = req.body || {};
  const jobId = nanoid();
  jobs[jobId] = { status: 'queued', progress: 0 };
  res.json({ jobId });

  // async worker
  (async () => {
    try {
      jobs[jobId].status = 'processing';
      jobs[jobId].progress = 10;

      const outPath = path.join(VIDEOS_DIR, `${jobId}.mp4`);

      // build ffmpeg filtergraph to generate a placeholder video with text overlays
      const size = ratio === '16:9' ? '1280x720' : (ratio === '1:1' ? '1080x1080' : '1080x1920');
      const bg = 'color=c=black';
      const txt = `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='ClipTutor: '+\'${task.replace(/:/g,'-').slice(0,60)}\':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=(h/2-24)`;

      const args = [
        '-y',
        '-f','lavfi','-i',`${bg}:s=${size}:d=${Math.max(5, Math.min(120, Number(lengthSec)||30))}`,
        '-f','lavfi','-i','sine=frequency=880:duration=3',
        '-filter_complex', txt,
        '-shortest',
        '-c:v','libx264','-pix_fmt','yuv420p',
        '-c:a','aac','-b:a','128k',
        outPath
      ];

      await runFfmpeg(args, (p)=> jobs[jobId].progress = Math.min(95, 10 + Math.floor(p*0.8)));

      const baseUrl = process.env.PUBLIC_BASE_URL || '';
      const origin = baseUrl || ''; // prefer env; if not set, client should hit /videos/...
      jobs[jobId].status = 'done';
      jobs[jobId].progress = 100;
      jobs[jobId].videoUrl = (origin ? origin.replace(/\/$/,'') : '') + `/videos/${jobId}.mp4`;
    } catch (e) {
      jobs[jobId].status = 'error';
      jobs[jobId].error = e.message || String(e);
    }
  })();
});

app.get('/api/generate-video/status', (req, res) => {
  const { jobId } = req.query;
  if (!jobId || !jobs[jobId]) return res.status(404).send('job not found');
  res.json({ jobId, ...jobs[jobId] });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('ClipTutor backend on :' + port));

function runFfmpeg(args, onProgress){
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', args);
    ff.stderr.setEncoding('utf8');
    ff.stderr.on('data', chunk => {
      // crude progress by parsing time=; here we just bump
      if (onProgress) onProgress((jobs.progress||0)+1);
    });
    ff.on('exit', code => {
      if (code === 0) resolve();
      else reject(new Error('ffmpeg exited with code ' + code));
    });
  });
}