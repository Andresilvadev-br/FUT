// Stub de tipos do BRASFC original: o V2 guarda os elencos no próprio save, então só o formato do
// atleta é necessário aqui (o gerador de elencos reais do BRASFC 1 depende do banco de clubes dele).
import type { Attributes } from '#lib/engine/attributes.ts';
import type { Position } from './positions.ts';

export interface SquadPlayer {
	id: string;
	name: string;
	shortName: string;
	number: number;
	position: Position;
	age: number;
	overall: number;
	potential: number;
	condition: number;
	attributes: Attributes;
	pending?: boolean;
	cbfId?: string;
	birthDate?: string;
	secondary?: Position[];
}
