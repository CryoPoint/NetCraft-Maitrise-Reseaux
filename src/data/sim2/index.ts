import { Scenario } from '../../types/network';
import { SIM2_PART1_SCENARIOS } from './part1';
import { SIM2_PART2_SCENARIOS } from './part2';
import { SIM2_SECURITY_SCENARIOS } from '../securityScenarios';

export const SIM2_SCENARIOS: Scenario[] = [
  ...SIM2_PART1_SCENARIOS,
  ...SIM2_PART2_SCENARIOS,
  ...SIM2_SECURITY_SCENARIOS,
];
