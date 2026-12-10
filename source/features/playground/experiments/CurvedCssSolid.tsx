import { Cell } from "retend";
import type { RouteComponent } from "retend/router";
import { Input } from "retend-utils/components";
import { Box } from "./Box";
import { PlaygroundLayout } from "@/features/playground/components/PlaygroundLayout";
import { RotateIcon } from "@/components/icons/rotate";
import { SITE_URL } from "@/shared/constants";
import classes from "./CurvedCssSolid.module.css";
import {
  Viewer,
  type ViewerTransform,
} from "@/features/playground/components/Viewer/Viewer";
import { InteractionPanel } from "@/features/playground/components/InteractionPanel/InteractionPanel";
import {
  DimensionsSection,
  RotationSection,
  type Dimension,
  type RotationAxis,
} from "./CurvedCssSolidSections";

const PRESETS = {
  cube: { height: 200, width: 200, depth: 200, curve: 0 },
  pill: { height: 100, width: 300, depth: 100, curve: 50 },
  card: { height: 400, width: 300, depth: 20, curve: 15 },
  tower: { height: 500, width: 150, depth: 150, curve: 10 },
} as const;

type PresetKey = keyof typeof PRESETS;

const renderQuickPresets = (applyPreset: (preset: PresetKey) => void) => (
  <div class={classes.section}>
    <h3>Quick Presets</h3>
    <div class={classes.presetGrid}>
      <button type="button" onClick={() => applyPreset("cube")}>
        Cube
      </button>
      <button type="button" onClick={() => applyPreset("pill")}>
        Pill
      </button>
      <button type="button" onClick={() => applyPreset("card")}>
        Card
      </button>
      <button type="button" onClick={() => applyPreset("tower")}>
        Tower
      </button>
    </div>
  </div>
);

/** The box's dimensions, with the presets and sliders that change them. */
function useBoxShape() {
  const height = Cell.source(354);
  const width = Cell.source(354);
  const depth = Cell.source(110);
  const curve = Cell.source(30);
  const dimensions = { height, width, depth, curve };

  const handleDimensionChange = (dimension: Dimension, value: number) => {
    dimensions[dimension].set(value);
  };

  const applyPreset = (preset: PresetKey) => {
    const p = PRESETS[preset];
    Cell.batch(() => {
      height.set(p.height);
      width.set(p.width);
      depth.set(p.depth);
      curve.set(p.curve);
    });
  };

  return { ...dimensions, applyPreset, handleDimensionChange };
}

const CurvedCssSolid: RouteComponent = () => {
  const rx = Cell.source(25);
  const ry = Cell.source(-35);
  const rz = Cell.source(-0.5);
  const scale = Cell.source(1);
  const isAutoRotating = Cell.source(false);
  const color = Cell.source("#6074dd");
  const rotation = { rx, ry, rz };
  const { height, width, depth, curve, applyPreset, handleDimensionChange } =
    useBoxShape();

  const handleRotationChange = (axis: RotationAxis, value: number) => {
    rotation[axis].set(value);
  };

  const handleTransformChange = (transform: ViewerTransform) => {
    Cell.batch(() => {
      rx.set(transform.rx);
      ry.set(transform.ry);
      rz.set(transform.rz);
      scale.set(transform.scale);
    });
  };

  const headerActions = [
    {
      icon: RotateIcon,
      title: "Toggle Auto-Rotate",
      isActive: isAutoRotating,
      onClick: () => isAutoRotating.set(!isAutoRotating.get()),
    },
  ];

  return (
    <div class={classes.app}>
      <PlaygroundLayout
        title="Curved CSS Solid"
        hint="Interactive 3D CSS Experiment"
      >
        <div class={classes.immersiveContainer}>
          <Viewer
            rx={rx}
            ry={ry}
            rz={rz}
            scale={scale}
            isAutoRotating={isAutoRotating}
            onTransformChange={handleTransformChange}
          >
            <Box
              height={height}
              width={width}
              depth={depth}
              curve={curve}
              color={color}
            />
          </Viewer>

          <InteractionPanel headerActions={headerActions}>
            {renderQuickPresets(applyPreset)}

            <DimensionsSection
              height={height}
              width={width}
              depth={depth}
              curve={curve}
              onDimensionChange={handleDimensionChange}
            />

            <div class={classes.section}>
              <h3>Appearance</h3>
              <div class={classes.colorPickerWrapper}>
                <Input
                  id="input-color"
                  aria-label="Color"
                  type="color"
                  model={color}
                />
                <span style={{ color }}>{color}</span>
              </div>
            </div>

            <RotationSection
              rx={rx}
              ry={ry}
              rz={rz}
              onRotationChange={handleRotationChange}
            />
          </InteractionPanel>
        </div>
      </PlaygroundLayout>
    </div>
  );
};

CurvedCssSolid.metadata = () => ({
  title: "Curved CSS Solid | Playground",
  description: "A volumetric 3D box using pure CSS transforms without WebGL.",
  ogTitle: "Curved CSS Solid | Playground",
  ogDescription: "A volumetric 3D box using pure CSS transforms without WebGL.",
  ogImage: `${SITE_URL}/og/curved-css-solid.png`,
  twitterTitle: "Curved CSS Solid | Playground",
  twitterDescription:
    "A volumetric 3D box using pure CSS transforms without WebGL.",
  twitterImage: `${SITE_URL}/og/curved-css-solid.png`,
  viewport: "width=device-width, initial-scale=1.0",
});

export default CurvedCssSolid;
