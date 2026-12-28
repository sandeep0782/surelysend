import data from "./advanced-tool-data.json";
import type { Tool } from "./advanced-tool-types";
export const advancedTools = data as unknown as Record<string,Tool>;
