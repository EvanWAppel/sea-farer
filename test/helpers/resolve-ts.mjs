import { registerHooks } from "node:module";
import { extname } from "node:path";

// The simulator uses extensionless imports. Resolve those like Vite in native test workers.
registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier.startsWith(".") &&
      !extname(specifier) &&
      context.parentURL &&
      new URL(context.parentURL).pathname.endsWith(".ts")
    )
      return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
