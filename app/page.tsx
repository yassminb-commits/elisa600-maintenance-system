'use client';

import React, { useEffect, useMemo, useState } from 'react';

type SectionTab =
  | 'accueil'
  | 'dashboard'
  | 'pannes'
  | 'historique'
  | 'preventif'
  | 'ordres'
  | 'guide';

type MaintenanceType = 'Préventif' | 'Correctif (Panne)' | 'Contrôle / Calibration';
type PriorityLevel = 'Normale' | 'Urgente' | 'Critique';
type RecordStatus = 'En cours' | 'Planifié' | 'Terminé';

interface ElisaRecord {
  id: string;
  ficheCode: string;
  serialNumber: string;
  facility: string;
  date: string;
  type: MaintenanceType;
  priority: PriorityLevel;
  status: RecordStatus;
  symptomOrTask: string;
  actionTaken: string;
  technician: string;
}

const STORAGE_KEY = 'elisa600_gmao_records_v1';

const INITIAL_RECORDS: ElisaRecord[] = [
  {
    id: 'rec-1',
    ficheCode: 'INT-EL600-001',
    serialNumber: 'EL600-TN-204',
    facility: 'Clinique Méditerranée',
    date: '2026-11-18',
    type: 'Préventif',
    priority: 'Normale',
    status: 'Terminé',
    symptomOrTask: 'Maintenance préventive trimestrielle — capteurs débit, valves et filtres',
    actionTaken: 'Nettoyage circuit pneumatique, vérification étanchéité et test cycle complet',
    technician: 'Équipe Technique Medizin',
  },
  {
    id: 'rec-2',
    ficheCode: 'INT-EL600-002',
    serialNumber: 'EL600-TN-118',
    facility: 'Polyclinique du Littoral',
    date: '2026-12-02',
    type: 'Correctif (Panne)',
    priority: 'Urgente',
    status: 'En cours',
    symptomOrTask: 'Alarme pression / fluctuation mesure sur ventilateur ELISA 600',
    actionTaken: 'Diagnostic capteur différentiel et contrôle alimentation interne en cours',
    technician: 'Technicien Biomédical',
  },
  {
    id: 'rec-3',
    ficheCode: 'INT-EL600-003',
    serialNumber: 'EL600-TN-204',
    facility: 'Clinique Méditerranée',
    date: '2026-12-15',
    type: 'Contrôle / Calibration',
    priority: 'Normale',
    status: 'Planifié',
    symptomOrTask: 'Vérification périodique des paramètres ventilatoires ELISA 600',
    actionTaken: 'Préparation kit de test et certificat de conformité',
    technician: 'Équipe Technique Medizin',
  },
];

const QUICK_LINKS: Array<{
  id: SectionTab;
  code: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'dashboard',
    code: '01',
    title: 'Dashboard ELISA 600',
    subtitle: 'KPI, état des interventions et suivi global',
  },
  {
    id: 'pannes',
    code: '02',
    title: 'Registre des pannes',
    subtitle: 'Déclarer et suivre chaque défaillance ELISA 600',
  },
  {
    id: 'historique',
    code: '03',
    title: 'Historique des interventions',
    subtitle: 'Correctif, préventif et contrôle ELISA 600',
  },
  {
    id: 'preventif',
    code: '04',
    title: 'Plan préventif',
    subtitle: 'Échéances, contrôles périodiques et réalisation',
  },
  {
    id: 'ordres',
    code: '05',
    title: 'Ordres de travail',
    subtitle: 'Suivi des OT et priorités sur site',
  },
  {
    id: 'guide',
    code: '06',
    title: 'Protocole & Guide ELISA 600',
    subtitle: 'Points de contrôle dédiés à l’ELISA 600',
  },
];

export default function Page() {
  const [activeTab, setActiveTab] = useState<SectionTab>('accueil');
  const [records, setRecords] = useState<ElisaRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [logoError, setLogoError] = useState(false);

  // Form states for new ELISA 600 record
  const [serialNumber, setSerialNumber] = useState('EL600-');
  const [facility, setFacility] = useState('');
  const [date, setDate] = useState('');

useEffect(() => {
  setDate(new Date().toISOString().slice(0, 10));
}, []);

useEffect(() => {
  setDate(new Date().toISOString().slice(0, 10));
}, []);  const [type, setType] = useState<MaintenanceType>('Correctif (Panne)');
  const [priority, setPriority] = useState<PriorityLevel>('Normale');
  const [status, setStatus] = useState<RecordStatus>('En cours');
  const [symptomOrTask, setSymptomOrTask] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [technician, setTechnician] = useState('');

  // Filters
  const [filterType, setFilterType] = useState<'Tous' | MaintenanceType>('Tous');
  const [filterStatus, setFilterStatus] = useState<'Tous' | RecordStatus>('Tous');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRecords(parsed);
          setHydrated(true);
          return;
        }
      }
      setRecords(INITIAL_RECORDS);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_RECORDS));
    } catch {
      setRecords(INITIAL_RECORDS);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota issues
    }
  }, [records, hydrated]);

  const stats = useMemo(() => {
    const total = records.length;
    const pannes = records.filter((r) => r.type === 'Correctif (Panne)').length;
    const preventif = records.filter((r) => r.type === 'Préventif').length;
    const enCours = records.filter((r) => r.status !== 'Terminé').length;
    const termine = records.filter((r) => r.status === 'Terminé').length;
    return { total, pannes, preventif, enCours, termine };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const matchType = filterType === 'Tous' || item.type === filterType;
      const matchStatus = filterStatus === 'Tous' || item.status === filterStatus;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        item.ficheCode.toLowerCase().includes(q) ||
        item.serialNumber.toLowerCase().includes(q) ||
        item.facility.toLowerCase().includes(q) ||
        item.symptomOrTask.toLowerCase().includes(q) ||
        item.technician.toLowerCase().includes(q);
      return matchType && matchStatus && matchQuery;
    });
  }, [records, filterType, filterStatus, searchQuery]);

  function handleAddRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!symptomOrTask.trim()) return;

    const nextNum = String(records.length + 1).padStart(3, '0');
    const cleanSerial = serialNumber.trim() || 'ELISA 600';
    const newItem: ElisaRecord = {
      id: `${Date.now()}`,
      ficheCode: `INT-EL600-${nextNum}`,
      serialNumber: cleanSerial,
      facility: facility.trim() || 'Service Biomédical',
      date: date || new Date().toISOString().slice(0, 10),
      type,
      priority,
      status,
      symptomOrTask: symptomOrTask.trim(),
      actionTaken: actionTaken.trim() || 'En attente de diagnostic / intervention',
      technician: technician.trim() || 'Technicien Medizin',
    };

    setRecords((prev) => [newItem, ...prev]);
    setSymptomOrTask('');
    setActionTaken('');
    setActiveTab('historique');
  }

  function handleToggleStatus(id: string) {
    setRecords((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStatus: RecordStatus =
          item.status === 'Terminé'
            ? 'En cours'
            : item.status === 'En cours'
            ? 'Terminé'
            : 'En cours';
        return { ...item, status: nextStatus };
      })
    );
  }

  function handleDeleteRecord(id: string) {
    setRecords((prev) => prev.filter((item) => item.id !== id));
  }

  function handleExportCsv() {
    const headers = [
      'Code Fiche',
      'Equipement',
      'N Serie',
      'Etablissement',
      'Date',
      'Type',
      'Priorite',
      'Statut',
      'Panne / Tache',
      'Action Effectuee',
      'Technicien',
    ];
    const rows = records.map((r) => [
      r.ficheCode,
      'ELISA 600',
      r.serialNumber,
      r.facility,
      r.date,
      r.type,
      r.priority,
      r.status,
      r.symptomOrTask,
      r.actionTaken,
      r.technician,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `elisa600-maintenance-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Top Header: Logo Left + Company Contact Right */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          {/* Left: Company Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('accueil')}
            className="flex items-center gap-3 text-left focus:outline-none"
            title="Retour à l'accueil ELISA 600"
          >
            {!logoError ? (
              <img
                src="/logo-medizin.png"
                alt="Medizin-Technik Service Logo"
                onError={() => setLogoError(true)}
                className="h-14 w-auto object-contain sm:h-16"
              />
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-[#9EC947]/50 bg-[#9EC947]/10 px-3 py-2">
                <span className="inline-block h-3.5 w-3.5 rounded-full bg-[#7FB324]" />
                <span className="text-base font-bold tracking-tight text-slate-800">
                  Medizin-Technik <span className="text-[#6FA11B]">Service</span>
                </span>
              </div>
            )}
          </button>

          {/* Right: Contact Info */}
          <div className="text-xs leading-relaxed text-slate-700 sm:text-right sm:text-sm">
            <div className="font-semibold text-slate-900">
              Medizin-Technik Service — Équipement ELISA 600
            </div>
            <div>
              <span className="text-slate-500">Site : </span>
              <a
                href="https://www.medizin-tunisia.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#5E8C12] underline decoration-[#9EC947] underline-offset-2 hover:text-[#466A0B]"
              >
                https://www.medizin-tunisia.com/
              </a>
            </div>
            <div>
              <span className="text-slate-500">E-mail : </span>
              <a
                href="mailto:direction@medizin-tunisia.com"
                className="font-medium text-[#5E8C12] underline decoration-[#9EC947] underline-offset-2 hover:text-[#466A0B]"
              >
                direction@medizin-tunisia.com
              </a>
            </div>
            <div>
              <span className="text-slate-500">Téléphone : </span>
              <a
                href="tel:+216442240"
                className="font-medium text-[#5E8C12] hover:text-[#466A0B]"
              >
                +216 442 240
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Banner in Medizin Green + White */}
      <section className="bg-gradient-to-r from-[#5E8C12] via-[#74A61E] to-[#8BC02C] text-white shadow-sm">
        <div className="mx-auto max-w-6xl px-4 py-7 text-center sm:px-6 sm:py-8">
          <div className="mx-auto mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-medium tracking-wide text-white">
            <span>ÉQUIPEMENT DÉDIÉ UNIQUEMENT : ELISA 600</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-wide uppercase sm:text-3xl md:text-4xl">
            DASHBOARD MAINTENANCE — ELISA 600
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm italic text-white/95 sm:text-base">
            « Pilotez la maintenance, suivez les pannes et sécurisez la disponibilité de l’appareil ELISA 600. »
          </p>
          <div className="mt-4">
            <span className="inline-block rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-[#4E750E] shadow-xs sm:text-sm">
              Système GMAO Dédié — ELISA 600 • Medizin-Technik Service
            </span>
          </div>
        </div>
      </section>

      {/* Navigation Strip */}
      <nav className="border-b border-slate-200 bg-slate-50/80">
        <div className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 py-2.5 sm:px-6">
          {[
            { id: 'accueil' as SectionTab, label: 'Accueil ELISA 600' },
            { id: 'dashboard' as SectionTab, label: 'Dashboard & KPIs' },
            { id: 'pannes' as SectionTab, label: 'Registre des pannes' },
            { id: 'historique' as SectionTab, label: 'Historique' },
            { id: 'preventif' as SectionTab, label: 'Plan préventif' },
            { id: 'ordres' as SectionTab, label: 'Ordres de travail' },
            { id: 'guide' as SectionTab, label: 'Guide ELISA 600' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? 'bg-[#6B9E17] text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-[#9EC947]/15 hover:text-[#4E750E] border border-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {activeTab === 'accueil' && (
          <div className="space-y-8">
            {/* Presentation Block */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-sm font-bold tracking-wider text-[#5E8C12] uppercase">
                Présentation de l’outil — ELISA 600
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                « Ce tableau de bord est conçu exclusivement pour le suivi de la maintenance de l’appareil{' '}
                <strong className="font-semibold text-slate-900">ELISA 600</strong> : enregistrer les pannes,
                suivre les interventions préventives et correctives, gérer les ordres de travail et consulter
                l’historique complet de l’équipement. »
              </p>
            </section>

            {/* Quick Access Grid (Structured like the reference sheet) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold tracking-wider text-[#5E8C12] uppercase">
                  Accès rapide — Modules ELISA 600
                </h2>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="rounded-lg border border-[#74A61E] bg-white px-3 py-1.5 text-xs font-semibold text-[#5E8C12] transition hover:bg-[#9EC947]/15"
                >
                  Exporter CSV / Excel
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {QUICK_LINKS.map((item, idx) => {
                  const isPrimaryCol = idx % 2 === 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className="group flex items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white text-left shadow-2xs transition hover:border-[#74A61E] hover:shadow-sm"
                    >
                      <div
                        className={`flex shrink-0 items-center gap-2 px-4 py-3.5 text-xs font-bold text-white sm:text-sm ${
                          isPrimaryCol ? 'bg-[#5E8C12]' : 'bg-[#74A61E]'
                        }`}
                      >
                        <span>▶</span>
                        <span>
                          {item.code} · {item.title}
                        </span>
                      </div>
                      <div className="flex flex-1 items-center px-4 py-3 text-xs text-slate-600 group-hover:text-slate-900 sm:text-sm">
                        {item.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Quick Start Note */}
            <section className="rounded-lg border border-[#9EC947]/50 bg-[#9EC947]/10 p-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
              <p>
                <strong>Démarrage :</strong> 1) Consultez l’état global de l’<strong>ELISA 600</strong> dans{' '}
                <em>Dashboard ELISA 600</em> • 2) Ajoutez vos pannes ou interventions dans{' '}
                <em>Registre des pannes</em> • 3) Suivez la réalisation dans <em>Historique des interventions</em>.
              </p>
              <p className="mt-1.5 font-medium text-[#547C10]">
                ✓ Périmètre exclusif : Toutes les fiches et indicateurs de cette application concernent uniquement l’appareil ELISA 600.
              </p>
            </section>
          </div>
        )}

        {activeTab !== 'accueil' && (
          <div className="space-y-6">
            {/* KPI Summary Bar for ELISA 600 */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Total Fiches ELISA 600</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</div>
              </div>
              <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">En cours / Planifié</div>
                <div className="mt-1 text-2xl font-bold text-amber-600">{stats.enCours}</div>
              </div>
              <div className="rounded-xl border border-slate-200 border-l-4 border-l-rose-500 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Pannes (Correctif)</div>
                <div className="mt-1 text-2xl font-bold text-rose-600">{stats.pannes}</div>
              </div>
              <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#74A61E] bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Terminées / Préventif</div>
                <div className="mt-1 text-2xl font-bold text-[#5E8C12]">
                  {stats.termine} / {stats.preventif}
                </div>
              </div>
            </section>

            {/* Add Record Form (shown especially in pannes, ordres, preventif, or dashboard) */}
            {(activeTab === 'pannes' ||
              activeTab === 'ordres' ||
              activeTab === 'preventif' ||
              activeTab === 'dashboard') && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      Nouvelle fiche — ELISA 600
                    </h2>
                    <p className="text-xs text-slate-500">
                      Équipement : ELISA 600 uniquement
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Exporter CSV
                  </button>
                </div>

                <form onSubmit={handleAddRecord} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      N° Série ELISA 600
                    </label>
                    <input
                      type="text"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      placeholder="Ex: EL600-TN-305"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Établissement / Service
                    </label>
                    <input
                      type="text"
                      value={facility}
                      onChange={(e) => setFacility(e.target.value)}
                      placeholder="Ex: Hôpital / Clinique / Service"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Type d’intervention
                    </label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as MaintenanceType)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    >
                      <option value="Correctif (Panne)">Correctif (Panne)</option>
                      <option value="Préventif">Préventif</option>
                      <option value="Contrôle / Calibration">Contrôle / Calibration</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Priorité
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    >
                      <option value="Normale">Normale</option>
                      <option value="Urgente">Urgente</option>
                      <option value="Critique">Critique</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Statut
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as RecordStatus)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    >
                      <option value="En cours">En cours</option>
                      <option value="Planifié">Planifié</option>
                      <option value="Terminé">Terminé</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Description de la panne / tâche ELISA 600 *
                    </label>
                    <input
                      type="text"
                      required
                      value={symptomOrTask}
                      onChange={(e) => setSymptomOrTask(e.target.value)}
                      placeholder="Ex: Défaut valve proportionnelle ou contrôle préventif"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Technicien responsable
                    </label>
                    <input
                      type="text"
                      value={technician}
                      onChange={(e) => setTechnician(e.target.value)}
                      placeholder="Nom du technicien"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Diagnostic / Action effectuée
                    </label>
                    <input
                      type="text"
                      value={actionTaken}
                      onChange={(e) => setActionTaken(e.target.value)}
                      placeholder="Détails de réparation, pièces vérifiées ou réglages..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#74A61E] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#6B9E17] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#588311]"
                    >
                      + Enregistrer la fiche ELISA 600
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Protocol / Guide dedicated to ELISA 600 */}
            {activeTab === 'guide' && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Protocole & Contrôle Essentiel — ELISA 600
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Liste de vérification rapide dédiée au ventilateur / équipement ELISA 600
                </p>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                  <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <strong>1. Alimentation & Démarrage :</strong> Vérifier la mise sous tension, l’autotest initial et l’absence d’alarmes actives sur l’ELISA 600.
                  </li>
                  <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <strong>2. Circuit Pneumatique & Capteurs :</strong> Contrôler l’étanchéité, les pressions/débits et l’état des filtres et capteurs.
                  </li>
                  <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <strong>3. Alarmes & Sécurité :</strong> Tester la réponse aux alarmes critiques et la stabilité des paramètres avant remise en service.
                  </li>
                </ul>
              </section>
            )}

            {/* Records Table */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Suivi des fiches ELISA 600 ({filteredRecords.length})
                </h2>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher (N° série, site, panne...)"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#74A61E] focus:outline-none sm:text-sm"
                  />
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as 'Tous' | MaintenanceType)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#74A61E] focus:outline-none sm:text-sm"
                  >
                    <option value="Tous">Tous types</option>
                    <option value="Correctif (Panne)">Correctif (Panne)</option>
                    <option value="Préventif">Préventif</option>
                    <option value="Contrôle / Calibration">Contrôle / Calibration</option>
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as 'Tous' | RecordStatus)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#74A61E] focus:outline-none sm:text-sm"
                  >
                    <option value="Tous">Tous statuts</option>
                    <option value="En cours">En cours</option>
                    <option value="Planifié">Planifié</option>
                    <option value="Terminé">Terminé</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="px-3 py-2.5 font-semibold">Code</th>
                      <th className="px-3 py-2.5 font-semibold">Équipement</th>
                      <th className="px-3 py-2.5 font-semibold">N° Série</th>
                      <th className="px-3 py-2.5 font-semibold">Date</th>
                      <th className="px-3 py-2.5 font-semibold">Type</th>
                      <th className="px-3 py-2.5 font-semibold">Panne / Tâche</th>
                      <th className="px-3 py-2.5 font-semibold">Statut</th>
                      <th className="px-3 py-2.5 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {rec.ficheCode}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-semibold text-[#5E8C12]">
                          ELISA 600
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                          {rec.serialNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                          {rec.date}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                          {rec.type}
                        </td>
                        <td className="px-3 py-3 text-slate-700 min-w-[200px]">
                          <div className="font-medium text-slate-900">{rec.symptomOrTask}</div>
                          <div className="text-xs text-slate-500">
                            {rec.facility} • {rec.technician}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              rec.status === 'Terminé'
                                ? 'bg-[#9EC947]/25 text-[#4E750E]'
                                : rec.status === 'En cours'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(rec.id)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Changer statut
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(rec.id)}
                              className="rounded border border-rose-200 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredRecords.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                          Aucune fiche ELISA 600 ne correspond aux filtres sélectionnés.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
