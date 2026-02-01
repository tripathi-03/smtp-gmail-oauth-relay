import { config } from "./config";
import { createSmtpServer } from "./smtp";

const server = createSmtpServer();

server.listen(config.smtpPort, config.smtpHost, () => {
  console.log(
    `SMTP relay listening on ${config.smtpHost}:${config.smtpPort}`
  );
});

server.on("error", (error: Error) => {
  console.error("SMTP server error", error);
});
