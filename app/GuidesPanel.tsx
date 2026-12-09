'use client';

import { useState } from 'react';
import { ChevronLeft, Search } from 'lucide-react';
import {
  generalSafety,
  postRepairChecks,
  imageUrl,
  lookupErrorCode,
  searchGuides,
  tools,
  type Note,
  type NoteLevel,
  type RepairGuide,
} from './guideReparation';

const noteCls: Record<NoteLevel, string> = {
  avertissement: 'bg-rose-50 border-rose-300 text-rose-800',
  attention: 'bg-amber-50 border-amber-300 text-amber-800',
  remarque: 'bg-sky-50 border-sky-300 text-sky-800',
};

const noteLabel: Record<NoteLevel, string> = {
  avertissement: 'Avertissement',
  attention: 'Attention',
  remarque: 'Remarque',
};

function NoteBox({ note }: { note: Note }) {
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${noteCls[note.level]}`}>
      <strong className="uppercase">{noteLabel[note.level]} :</strong> {note.text}
    </div>
  );
}

export default function GuidesPanel() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<RepairGuide | null>(null);
  const [code, setCode] = useState('');
  const [codeMsg, setCodeMsg] = useState('');

  const results = searchGuides(query);

  const handleCode = () => {
    if (!code.trim()) return;
    const r = lookupErrorCode(code);
    if (r) {
      setSelected(r.guide);
      setCodeMsg(`${r.entry.code} — ${r.entry.message}. Cause probable : ${r.entry.probableCause}. Action : ${r.entry.action}`);
    } else {
      setCodeMsg('Code introuvable.');
    }
  };

  // ---------- VUE DÉTAIL ----------
  if (selected) {
    return (
      <div className="space-y-2.5 text-xs">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4d7c0f] hover:underline"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Retour aux guides
        </button>

        <h4 className="text-sm font-extrabold text-slate-900">{selected.title}</h4>

        {codeMsg && (
          <div className="rounded-lg bg-lime-50 border border-[#9EC947] px-2.5 py-1.5 text-[11px] text-lime-900">
            {codeMsg}
          </div>
        )}

        {generalSafety.map((n) => (
          <NoteBox key={n.text} note={n} />
        ))}

        <div>
          <div className="font-bold text-slate-800 mb-1">Symptômes</div>
          <div className="flex flex-wrap gap-1">
            {selected.symptoms.map((s) => (
              <span key={s} className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px]">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="font-bold text-slate-800 mb-1">Pièces à prévoir</div>
          <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
            {selected.parts.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>

        {selected.figures.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {selected.figures.map((f) => (
              <figure key={f.file} className="rounded-lg border border-slate-200 p-1.5 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(f.file)}
                  alt={f.caption}
                  className="w-full h-28 object-cover rounded"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <figcaption className="mt-1 text-[10px] text-slate-500">{f.caption}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {selected.notes.map((n) => (
          <NoteBox key={n.text} note={n} />
        ))}

        <div>
          <div className="font-bold text-slate-800 mb-1">Étapes</div>
          <ol className="space-y-1.5">
            {selected.steps.map((s, i) => (
              <li key={s} className="flex gap-2 text-slate-700">
                <span className="w-4 h-4 rounded-full bg-lime-100 text-lime-900 font-bold text-[10px] flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>

        {selected.toVerify && selected.toVerify.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
            <strong>À confirmer avec le manuel de service :</strong> {selected.toVerify.join(' ; ')}
          </div>
        )}

        <div>
          <div className="font-bold text-slate-800 mb-1">Contrôles après réparation</div>
          <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
            {postRepairChecks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <details className="rounded-lg border border-slate-200 px-2.5 py-1.5">
          <summary className="cursor-pointer font-bold text-slate-800">Outillage</summary>
          <ul className="list-disc pl-4 mt-1 text-slate-700 space-y-0.5">
            {tools.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </details>
      </div>
    );
  }

  // ---------- VUE LISTE ----------
  return (
    <div className="space-y-2.5 text-xs">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un symptôme, une pièce..."
          className="w-full rounded-md border border-slate-300 pl-8 pr-2 py-1.5 text-xs outline-none focus:border-[#9EC947]"
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCode();
        }}
        className="flex items-center gap-1.5"
      >
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code d'erreur affiché à l'écran"
          className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-[#9EC947]"
        />
        <button type="submit" className="px-3 py-1.5 rounded-md bg-[#9EC947] text-slate-900 text-xs font-extrabold">
          Chercher
        </button>
      </form>

      {codeMsg && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700">
          {codeMsg}
        </div>
      )}

      <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
        {"Les codes d'erreur sont des modèles (XXX-n) : à remplacer par les codes réels du manuel de service."}
      </div>

      {results.length === 0 ? (
        <p className="text-slate-400 text-center py-6">Aucun guide trouvé.</p>
      ) : (
        results.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              setSelected(g);
              setCodeMsg('');
            }}
            className="w-full text-left rounded-lg border border-slate-200 hover:border-[#9EC947] p-2.5 bg-white transition-all"
          >
            <div className="font-bold text-slate-900">{g.title}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">{g.symptoms.slice(0, 2).join(' • ')}</p>
            <div className="mt-1 text-[10px] font-bold text-lime-800">{g.steps.length} étapes</div>
          </button>
        ))
      )}
    </div>
  );
}