const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ROOT_DIR = path.resolve(__dirname, '..'); // Serve parent folder

const MIME_TYPES = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.json': 'application/json'
};

function scanFolder(dir, baseDir) {
  const files = [];
  const images = [];
  const excludedDirs = ['node_modules', '.git', '.gemini', 'brain', '.system_generated', 'stitch-canvas-explorer'];
  const excludedFiles = ['viewer.html', 'file-scanner.js', 'server.js', 'project-map.js', 'run-workspace.ps1', 'implementation_plan.md', 'task.md', 'walkthrough.md'];

  function traverse(currentDir) {
    let list;
    try {
      list = fs.readdirSync(currentDir);
    } catch (e) {
      return;
    }
    for (const item of list) {
      const fullPath = path.join(currentDir, item);
      let stat;
      try {
        stat = fs.statSync(fullPath);
      } catch (e) {
        continue;
      }
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');

      if (stat.isDirectory()) {
        if (excludedDirs.includes(item)) continue;
        traverse(fullPath);
      } else if (stat.isFile()) {
        if (excludedFiles.includes(item)) continue;
        const ext = path.extname(item).toLowerCase();
        
        const fileObj = {
          name: item,
          type: 'file',
          path: relPath,
          size: stat.size
        };

        if (['.html', '.htm'].includes(ext)) {
          fileObj.fileType = 'html';
          files.push(fileObj);
        } else if (['.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif'].includes(ext)) {
          fileObj.fileType = 'image';
          images.push(fileObj);
        }
      }
    }
  }

  traverse(dir);
  files.sort((a, b) => a.path.localeCompare(b.path));
  images.sort((a, b) => a.path.localeCompare(b.path));
  return { files, images };
}

const server = http.createServer((req, res) => {
  const parsedUrl = req.url.split('?')[0];

  if (parsedUrl === '/api/scan') {
    try {
      const scanData = scanFolder(ROOT_DIR, ROOT_DIR);
      const responseBody = JSON.stringify({
        generatedAt: new Date().toISOString(),
        htmlCount: scanData.files.length,
        imageCount: scanData.images.length,
        files: scanData.files,
        images: scanData.images
      });

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(responseBody)
      });
      res.end(responseBody);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`Error scanning workspace: ${err.message}`);
    }
    return;
  }

  let urlPath = decodeURIComponent(parsedUrl.slice(1));
  if (urlPath === '') {
    urlPath = 'stitch-canvas-explorer/viewer.html';
  }

  const filePath = path.join(ROOT_DIR, urlPath);

  // Check if file is outside ROOT_DIR
  if (!filePath.startsWith(ROOT_DIR)) {
    res.statusCode = 403;
    res.end('Access Denied');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.statusCode = 404;
      res.end(`File not found: ${urlPath}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

function startServer(port) {
  server.listen(port, () => {
    console.log(`==========================================`);
    console.log(`Server started on http://localhost:${port}`);
    console.log(`Open http://localhost:${port}/stitch-canvas-explorer/viewer.html in your browser`);
    console.log(`Press Ctrl+C to stop the server`);
    console.log(`==========================================`);
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} is occupied, trying port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer(8080);
