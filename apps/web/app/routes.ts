import { index, type RouteConfig, route } from "@react-router/dev/routes";
import { localizedRoutes } from "./routing/manifest";

export default [
  ...localizedRoutes.map(({ id, path, file }) =>
    path === "/" ? index(file, { id }) : route(path.slice(1), file, { id }),
  ),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
