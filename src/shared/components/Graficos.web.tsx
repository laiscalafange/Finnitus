import type { ComponentProps } from "react";
import { VictoryChart as VictoryChartWeb, VictoryContainer } from "victory";

export { VictoryArea, VictoryAxis, VictoryBar, VictoryLabel, VictoryLine } from "victory";

export function VictoryChart(props: ComponentProps<typeof VictoryChartWeb>) {
  return (
    <VictoryChartWeb
      containerComponent={<VictoryContainer responsive={false} style={{ touchAction: "pan-y" }} />}
      {...props}
    />
  );
}
