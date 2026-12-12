import { playgroundExperimentRoutes } from "@/features/playground/playgroundExperimentRoutes";

export default {
  path: "/playground",
  // The experiments are listed on the home page's Playground tab; the old
  // list page at /playground is redirected there by the worker.
  children: playgroundExperimentRoutes,
};
