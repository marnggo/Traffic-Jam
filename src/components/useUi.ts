"use client";

import { useSyncExternalStore } from "react";
import type { SimulationController } from "@/lib/sim/controller";

/** Low-rate UI state (per tick / per command), never per frame. */
export const useUi = (ctrl: SimulationController) => useSyncExternalStore(ctrl.subscribe, ctrl.getUiState, ctrl.getUiState);
