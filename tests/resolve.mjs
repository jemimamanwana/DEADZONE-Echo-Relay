// Lets Node load the Lens's extensionless TypeScript imports ("./EchoCore").
import { registerHooks } from "node:module";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier)) {
      try { return next(specifier + ".ts", context); } catch { /* fall through */ }
    }
    return next(specifier, context);
  },
});
