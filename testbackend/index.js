import { createServer } from "./src/server.js";
import { config } from "./src/config.js";

const app = createServer();

app.listen(config.PORT, () => {
  console.log(`RAG resume backend listening on http://localhost:${config.PORT}`);
});

