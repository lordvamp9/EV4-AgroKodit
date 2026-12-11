// Se conserva el bloqueo de bootstrap ante cualquier base que ya tenga usuarios.
process.env.AGRO_DEMO_CLOUD = "true";
process.argv[2] = "demo";
await import("./bootstrap.js");
