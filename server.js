// server.js
const express = require('express');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());

app.post('/compile', async (req, res) => {
  const { videoUrl, timestamps } = req.body;
  if (!videoUrl || !Array.isArray(timestamps)) {
    return res.status(400).json({ error: 'Missing videoUrl or timestamps' });
  }

  const inputPath = path.join(__dirname, 'input.mp4');
  const outputPath = path.join(__dirname, 'output.mp4');

  // Step 1: Download video (using wget or curl)
  exec(`curl -L "${videoUrl}" --output ${inputPath}`, (err) => {
    if (err) return res.status(500).json({ error: 'Failed to download video' });

    // Step 2: Create list of clips to extract
    const clips = timestamps.map((t, i) => {
      const clipPath = path.join(__dirname, `clip_${i}.mp4`);
      return `ffmpeg -i ${inputPath} -ss ${t.start} -t ${t.duration} -c copy ${clipPath}`;
    });

    // Step 3: Execute all clip commands in sequence
    exec(clips.join(' && '), (err) => {
      if (err) return res.status(500).json({ error: 'Failed to clip video segments' });

      // Step 4: Create a file list for concat
      const concatList = timestamps.map((_, i) => `file 'clip_${i}.mp4'`).join('\n');
      fs.writeFileSync('files.txt', concatList);

      // Step 5: Merge them
      exec(`ffmpeg -f concat -safe 0 -i files.txt -c copy ${outputPath}`, (err) => {
        if (err) return res.status(500).json({ error: 'Failed to merge video' });

        res.sendFile(outputPath);
      });
    });
  });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
