import type { Cell } from "retend";
import classes from "./CurvedCssSolid.module.css";
import { RangeControl } from "./RangeControl";

export type Dimension = "height" | "width" | "depth" | "curve";
export type RotationAxis = "rx" | "ry" | "rz";

interface DimensionsSectionProps {
  height: Cell<number>;
  width: Cell<number>;
  depth: Cell<number>;
  curve: Cell<number>;
  onDimensionChange: (dimension: Dimension, value: number) => void;
}

export const DimensionsSection = (props: DimensionsSectionProps) => {
  const { height, width, depth, curve, onDimensionChange } = props;
  const handleHeightChange = (value: number) => {
    onDimensionChange("height", value);
  };
  const handleWidthChange = (value: number) => {
    onDimensionChange("width", value);
  };
  const handleDepthChange = (value: number) => {
    onDimensionChange("depth", value);
  };
  const handleCurveChange = (value: number) => {
    onDimensionChange("curve", value);
  };

  return (
    <div class={classes.section}>
      <h3>Dimensions</h3>
      <RangeControl
        id="input-height"
        label="H"
        min="0"
        max="600"
        value={height}
        onChange={handleHeightChange}
      />
      <RangeControl
        id="input-width"
        label="W"
        min="0"
        max="600"
        value={width}
        onChange={handleWidthChange}
      />
      <RangeControl
        id="input-depth"
        label="D"
        min="0"
        max="600"
        value={depth}
        onChange={handleDepthChange}
      />
      <RangeControl
        id="input-curve"
        label="Curve"
        min="0"
        max="100"
        step="0.1"
        value={curve}
        onChange={handleCurveChange}
      />
    </div>
  );
};

interface RotationSectionProps {
  rx: Cell<number>;
  ry: Cell<number>;
  rz: Cell<number>;
  onRotationChange: (axis: RotationAxis, value: number) => void;
}

export const RotationSection = (props: RotationSectionProps) => {
  const { rx, ry, rz, onRotationChange } = props;
  const handleRxChange = (value: number) => onRotationChange("rx", value);
  const handleRyChange = (value: number) => onRotationChange("ry", value);
  const handleRzChange = (value: number) => onRotationChange("rz", value);

  return (
    <div class={classes.section}>
      <h3>Rotation</h3>
      <RangeControl
        id="input-rx"
        label="X"
        min="-180"
        max="180"
        value={rx}
        onChange={handleRxChange}
      />
      <RangeControl
        id="input-ry"
        label="Y"
        min="-180"
        max="180"
        value={ry}
        onChange={handleRyChange}
      />
      <RangeControl
        id="input-rz"
        label="Z"
        min="-180"
        max="180"
        value={rz}
        onChange={handleRzChange}
      />
    </div>
  );
};
