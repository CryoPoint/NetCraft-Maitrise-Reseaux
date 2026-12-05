import { Scenario } from '../../types/network';
import { SIM3_PART1_SCENARIOS } from './part1';
import { SIM3_PART2_SCENARIOS } from './part2';
import { SIM3_SECURITY_SCENARIOS } from '../securityScenarios';

export const SIM3_SCENARIOS: Scenario[] = [
  ...SIM3_PART1_SCENARIOS,
  ...SIM3_PART2_SCENARIOS,
  ...SIM3_SECURITY_SCENARIOS,
];
