import { useMemo, useState } from 'react';
import { BookOpen, Clock, GraduationCap, Layers, Search, ShieldCheck } from 'lucide-react';
import {
  CE2_CURRICULUM_DOMAINS,
  CE2_SCHEDULE_GUARDRAILS,
  CE2_WEEKLY_QUOTAS,
  SOCLE_COMMUN_CYCLE2,
} from '../../data/ce2Curriculum';

export function Ce2ReferenceView() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomainId, setSelectedDomainId] = useState<string>('all');

  const filteredDomains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CE2_CURRICULUM_DOMAINS.filter((dom) => {
      if (selectedDomainId !== 'all' && dom.id !== selectedDomainId) return false;
      if (!q) return true;
      if (dom.discipline.toLowerCase().includes(q)) return true;
      return dom.subdomains.some(
        (sub) =>
          sub.title.toLowerCase().includes(q) ||
          sub.competencies.some((c) => c.label.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedDomainId]);

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* En-tête officiel Cycle 2 CE2 */}
        <section className="rounded-2xl bg-white border border-[#E6E1D8] text-[#1A2230] p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFECE5] px-2.5 py-1 text-xs font-medium text-[#535E70]">
                <GraduationCap className="w-4 h-4 text-[#2451B2]" />
                <span>Référentiel officiel Éducation nationale — CE2 (Fin de Cycle 2)</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A2230]">
                Horaires, Programmes CE2 &amp; Socle commun
              </h2>
              <p className="text-sm text-[#535E70] max-w-3xl leading-relaxed">
                Repères embarqués pour préparer vos séquences, lier vos évaluations A / PA / NA et
                préparer sereinement les bilans LSU et le bilan de fin de Cycle 2 avant l’entrée en
                CM1.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 shrink-0">
              <div className="rounded-xl bg-[#EDF2FC] px-4 py-2.5 text-center border border-[#C5D6F7]">
                <div className="text-xl font-bold text-[#2451B2] tabular-nums">
                  {CE2_SCHEDULE_GUARDRAILS.weeklyHours} h
                </div>
                <div className="text-[11px] font-medium text-[#535E70]">par semaine</div>
              </div>
              <div className="rounded-xl bg-[#EAF6F0] px-4 py-2.5 text-center border border-[#1D7A52]/20">
                <div className="text-xl font-bold text-[#1D7A52] tabular-nums">
                  {CE2_SCHEDULE_GUARDRAILS.annualHours} h
                </div>
                <div className="text-[11px] font-medium text-[#535E70]">par an</div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-[#535E70]">
            <span className="rounded-lg bg-[#FBF9F5] border border-[#E6E1D8] px-2.5 py-1">
              Max. 5 h 30 / jour
            </span>
            <span className="rounded-lg bg-[#FBF9F5] border border-[#E6E1D8] px-2.5 py-1">
              Max. 3 h 30 / demi-journée
            </span>
            <span className="rounded-lg bg-[#FBF9F5] border border-[#E6E1D8] px-2.5 py-1">
              Pause méridienne min. 1 h 30
            </span>
          </div>
        </section>

        {/* Tableau des volumes horaires */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Répartition horaire hebdomadaire et annuelle de référence (CE2)
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-extrabold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Discipline / Champ disciplinaire</th>
                  <th className="py-2.5 px-3">Volume hebdomadaire</th>
                  <th className="py-2.5 px-3">Volume annuel</th>
                  <th className="py-2.5 px-3">Précisions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CE2_WEEKLY_QUOTAS.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-2">
                      <span
                        style={{ backgroundColor: q.colorHex }}
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                      />
                      <span>{q.discipline}</span>
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-indigo-700 tabular-nums">
                      {q.weeklyLabel}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 tabular-nums">
                      {q.annualHours} h
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">
                      {q.note ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-indigo-50/60 font-black text-slate-900">
                  <td className="py-2.5 px-3">Total officiel Cycle 2 (CE2)</td>
                  <td className="py-2.5 px-3 text-indigo-800">24 h / sem.</td>
                  <td className="py-2.5 px-3 text-indigo-800">864 h / an</td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-slate-600">
                    Garde-fous souples utilisables dans l’emploi du temps
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Arborescence des compétences CE2 */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                Programmes & compétences CE2 utilisables dans vos évaluations
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher une compétence..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold focus:outline-none focus:bg-white focus:border-indigo-400"
                />
              </div>

              <select
                value={selectedDomainId}
                onChange={(e) => setSelectedDomainId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:border-indigo-400"
              >
                <option value="all">Toutes les disciplines</option>
                {CE2_CURRICULUM_DOMAINS.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.discipline}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredDomains.map((dom) => (
              <div
                key={dom.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: dom.colorHex }}
                      className="w-3 h-3 rounded-full shrink-0"
                    />
                    <h4 className="text-sm font-black text-slate-900">{dom.discipline}</h4>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600">
                    {dom.weeklyHours} / sem. · {dom.annualHours} h/an
                  </span>
                </div>

                {dom.workedSkills && dom.workedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {dom.workedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[11px] font-semibold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  {dom.subdomains.map((sub) => (
                    <div key={sub.id} className="rounded-xl bg-white border border-slate-200 p-3">
                      <div className="text-xs font-extrabold text-slate-800 mb-1.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{sub.title}</span>
                      </div>
                      <ul className="space-y-1">
                        {sub.competencies.map((comp) => (
                          <li
                            key={comp.id}
                            className="text-xs text-slate-600 pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-indigo-400"
                          >
                            {comp.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Socle commun (5 domaines, 8 composantes) */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Socle commun — Bilan de fin de Cycle 2 (5 domaines / 8 composantes)
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {SOCLE_COMMUN_CYCLE2.map((socle) => (
              <div
                key={socle.id}
                className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-2"
              >
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                  {socle.code}
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">{socle.title}</h4>
                <ul className="space-y-1">
                  {socle.components.map((cmp) => (
                    <li
                      key={cmp}
                      className="text-xs text-slate-600 pl-3 relative before:content-['–'] before:absolute before:left-0 before:text-emerald-600"
                    >
                      {cmp}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
