const http = require("http");
const zlib = require("zlib");

const login = process.env.LOGIN || "nerdysnake6";
const port = process.env.PORT || 3000;

function sendText(res, statusCode, text) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on("data", (chunk) => {
      chunks.push(chunk);
    });

    req.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    req.on("error", reject);
  });
}

function getBoundary(contentType) {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/);
  return match && (match[1] || match[2]);
}

function getFile(body, boundary) {
  const boundaryText = `--${boundary}`;
  let start = body.indexOf(boundaryText);

  while (start !== -1) {
    const headersStart = start + boundaryText.length + 2;
    const headersEnd = body.indexOf("\r\n\r\n", headersStart);

    if (headersEnd === -1) {
      return null;
    }

    const headers = body.toString("utf8", headersStart, headersEnd);
    const fileStart = headersEnd + 4;
    const fileEnd = body.indexOf(`\r\n${boundaryText}`, fileStart);

    if (fileEnd === -1) {
      return null;
    }

    if (headers.includes('name="file"')) {
      return body.slice(fileStart, fileEnd);
    }

    start = body.indexOf(boundaryText, fileEnd);
  }

  return null;
}

function showForm(res) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end('<form action="/zipper" method="POST" enctype="multipart/form-data"><input type="file" name="file"><input type="submit"></form>');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/login") {
    sendText(res, 200, login);
    return;
  }

  if (url.pathname === "/zipper" && req.method === "GET") {
    showForm(res);
    return;
  }

  if (url.pathname === "/zipper" && req.method === "POST") {
    const boundary = getBoundary(req.headers["content-type"] || "");

    if (!boundary) {
      sendText(res, 400, "Нужна форма multipart/form-data");
      return;
    }

    const body = await readBody(req);
    const file = getFile(body, boundary);

    if (!file) {
      sendText(res, 400, "Файл не найден");
      return;
    }

    zlib.gzip(file, (err, result) => {
      if (err) {
        sendText(res, 500, "Ошибка gzip");
        return;
      }

      res.setHeader("Content-Type", "application/gzip");
      res.setHeader("Content-Disposition", 'attachment; filename="result.gz"');
      res.end(result);
    });

    return;
  }

  sendText(res, 404, "Not found");
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Server started on port ${port}`);
});
