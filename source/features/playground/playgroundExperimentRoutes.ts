import { lazy } from "retend/router";

export const playgroundExperimentRoutes = [
  {
    path: "/postcards",
    component: lazy(
      () => import("@/features/playground/experiments/Postcards")
    ),
  },
  {
    path: "/window-seat",
    component: lazy(
      () => import("@/features/playground/experiments/TrainWindow")
    ),
  },
  {
    path: "/movie-canvas",
    component: lazy(
      () => import("@/features/playground/experiments/MovieCanvas")
    ),
  },
  {
    path: "/painting-wheel",
    component: lazy(
      () => import("@/features/playground/experiments/PaintingWheel")
    ),
  },
  {
    path: "/curved-css-solid",
    component: lazy(
      () => import("@/features/playground/experiments/CurvedCssSolid")
    ),
  },
  {
    path: "/ripple-effect",
    component: lazy(
      () => import("@/features/playground/experiments/RippleEffect")
    ),
  },
  {
    path: "/three-dimensional-marquee",
    component: lazy(
      () => import("@/features/playground/experiments/ThreeDimensionalMarquee")
    ),
  },
  {
    path: "/css-keyboard",
    component: lazy(
      () => import("@/features/playground/experiments/CssKeyboard")
    ),
  },
  {
    path: "/vinyl-player",
    component: lazy(
      () => import("@/features/playground/experiments/MusicPlayer")
    ),
  },
  {
    path: "/wallets",
    component: lazy(
      () => import("@/features/playground/experiments/WalletCards")
    ),
  },
  {
    path: "/glasses",
    component: lazy(() => import("@/features/playground/experiments/Glasses")),
  },
];
