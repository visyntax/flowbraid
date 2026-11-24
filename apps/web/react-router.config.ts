import type { Config } from "@react-router/dev/config";
import { prerenderPaths } from "./app/routing/manifest";

export default {
  ssr: false,
  prerender: prerenderPaths,
} satisfies Config;
