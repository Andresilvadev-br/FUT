// Worker de teste: cria uma carreira e joga rodadas com o motor oficial, dentro do runtime dos Workers.
import { V2, ENGINE_HASH } from '../../src/engine.generated.js';
export default {
  async fetch(req) {
    const { seed, rounds } = await req.json();
    const st = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-2' }], seed);
    for (let r = 0; r < rounds; r++) for (let i = 0; i < st.coaches.length; i++) V2.submitTurn(st);
    return Response.json({ engine: ENGINE_HASH, week: st.week, results: st.results });
  },
};
