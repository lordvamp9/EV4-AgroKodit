import { app } from "./app.js";
app.listen(
  Number(process.env.PORT || 3001),
  process.env.BIND_HOST || "127.0.0.1",
  () => console.log("API AgroKODIT en puerto " + (process.env.PORT || 3001)),
);
