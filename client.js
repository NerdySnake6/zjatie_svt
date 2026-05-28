const http = require("http");
const fs = require("fs");
const zlib = require("zlib");

const inputFile = "input.txt";
const chars = "123456789abcdefghijklmnopqrstuvwxyz";
const sizeGb = Number(process.argv[2] || 5);
const fileSize = Math.floor(sizeGb * 1024 * 1024 * 1024);
const chunk = chars.repeat(30000);

function createBigFile(done) {
  let written = 0;
  const file = fs.createWriteStream(inputFile);

  function write() {
    while (written < fileSize) {
      const left = fileSize - written;
      const data = left >= chunk.length ? chunk : chunk.slice(0, left);

      written += data.length;

      if (!file.write(data)) {
        file.once("drain", write);
        return;
      }
    }

    file.end(done);
  }

  write();
}

console.log(`Создаю файл примерно на ${sizeGb} ГБ...`);

createBigFile(() => {
  console.log("Файл создан, отправляю на сервер...");

  const req = http.request(
    {
      hostname: "127.0.0.1",
      port: 3000,
      method: "POST",
    },
    (res) => {
      res.on("data", (data) => {
        console.log(data.toString());
      });
    }
  );

  fs.createReadStream(inputFile)
    .pipe(zlib.createGzip())
    .pipe(req);
});
