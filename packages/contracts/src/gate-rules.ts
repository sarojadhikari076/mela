/** What a gate needs for its rules, so these work offline in the same shape. */
export type GateRule = { id: string; name: string; ticketTypeIds: readonly string[] };

export type GateChoice =
  | { kind: 'none' }
  | { kind: 'gate'; gate: GateRule }
  | { kind: 'required' }
  | { kind: 'unknown' }
  | { kind: 'not-allowed' };

/**
 * With no gates there's one way in, and nobody chooses. Once there are gates, every scan says which,
 * and door staff can only use the ones they're assigned (an empty list means any).
 */
export function chooseGate(
  gates: readonly GateRule[],
  gateId: string | undefined,
  assignedGateIds: readonly string[] | null,
): GateChoice {
  if (gates.length === 0) {
    return gateId === undefined ? { kind: 'none' } : { kind: 'unknown' };
  }

  if (gateId === undefined) {
    return { kind: 'required' };
  }

  const gate = gates.find(({ id }) => id === gateId);

  if (!gate) {
    return { kind: 'unknown' };
  }

  if (assignedGateIds && assignedGateIds.length > 0 && !assignedGateIds.includes(gate.id)) {
    return { kind: 'not-allowed' };
  }

  return { kind: 'gate', gate };
}

export function admitsTicketType(gate: GateRule, ticketTypeId: string): boolean {
  return gate.ticketTypeIds.length === 0 || gate.ticketTypeIds.includes(ticketTypeId);
}

/** Where to send someone at the wrong gate. */
export function gatesFor(gates: readonly GateRule[], ticketTypeId: string): string[] {
  return gates.filter((gate) => admitsTicketType(gate, ticketTypeId)).map(({ name }) => name);
}

/** The gates someone may choose from: their own, or every gate when they have none. */
export function usableGates<Gate extends GateRule>(
  gates: readonly Gate[],
  assignedGateIds: readonly string[] | null,
): Gate[] {
  return assignedGateIds && assignedGateIds.length > 0
    ? gates.filter(({ id }) => assignedGateIds.includes(id))
    : [...gates];
}
