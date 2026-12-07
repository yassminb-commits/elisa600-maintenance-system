"use client";

import React, { useState, useEffect } from "react";

interface MaintenanceRecord {
  id: string;
  serialNumber: string;
  department: string;
  type: "Préventive" | "Corrective";
  issue: string;
  technician: string;
  date: string;
  status: "En cours" | "Résolu" | "En attente pièce";
}

const INITIAL_DATA: MaintenanceRecord[] = [
  {
    id: "INT-001",
    serialNumber: "EL600-2024-884",
    department: "Réanimation Polyvalente",
    type: "Corrective",
    issue: "Alarme capteur O2 — Calibration requise",
    technician: "Yassmine B.",
    date: "2026-12-02",
    status: "Résolu",
  },
  {
    id: "INT-002",
    serialNumber: "EL600-2023-412",
    department: "Urgences / Soins Intensifs",
    type: "Préventive",
    issue: "Contrôle annuel + remplacement filtre HEPA",
    technician: "Yassmine B.",
    date: "2026-12-04",
    status: "En cours",
  },
];

export default function Elisa600Dashboard() {
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("Tous");

  // Form states
  const [serialNumber, setSerialNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [type, setType] = useState<"Préventive" | "Corrective">("Corrective");
  const [issue, setIssue] = useState("");
  const [technician, setTechnician] = useState("Yassmine B.");
  const [status, setStatus] = useState<"En cours" | "Résolu" | "En attente pièce">("En cours");

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("elisa600_records");
    if (saved) {
      setRecords(JSON.parse(saved));
    } else {
      setRecords(INITIAL_DATA);
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (records.length > 0) {
      localStorage.setItem("elisa600_records", JSON.stringify(records));
    }
  }, [records]);

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialNumber.trim() || !issue.trim()) return;

    const newRecord: MaintenanceRecord = {
      id: `INT-${String(records.length + 1).padStart(3, "0")}`,
      serialNumber,
      department: department || "Service Général",
      type,
      issue,
      technician: technician || "Technicien",
      date: new Date().toISOString().split("T")[0],
      status,
    };

    const updated = [newRecord, ...records];
    setRecords(updated);
    localStorage.setItem("elisa600_records", JSON.stringify(updated));

    setSerialNumber("");
    setDepartment("");
    setIssue("");
  };

  const toggleStatus = (id: string) => {
    const order: MaintenanceRecord["status"][] = ["En cours", "En attente pièce", "Résolu"];
    const updated = records.map((rec) => {
      if (rec.id === id) {
        const nextIndex = (order.indexOf(rec.status) + 1) % order.length;
        return { ...rec, status: order[nextIndex] };
      }
      return rec;
    });
    setRecords(updated);
    localStorage.setItem("elisa600_records", JSON.stringify(updated));
  };

  const deleteRecord = (id: string) => {
    const updated = records.filter((rec) => rec.id !== id);
    setRecords(updated);
    localStorage.setItem("elisa600_records", JSON.stringify(updated));
  };

  const filteredRecords = records.filter((rec) => {
    const matchesSearch =
      rec.serialNumber.toLowerCase().includes(search.toLowerCase()) ||
      rec.department.toLowerCase().includes(search.toLowerCase()) ||
      rec.issue.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filterStatus === "Tous" || rec.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const totalCount = records.length;
  const activeCount = records.filter((r) => r.status === "En cours").length;
  const pendingCount = records.filter((r) => r.status === "En attente pièce").length;
  const resolvedCount = records.filter((r) => r.status === "Résolu").length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      {/* Header */}
      <header className="bg-sky-900 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-sky-500 text-white text-xs font-bold px-2.5 py-1 rounded uppercase tracking-wider">
                GMAO Biomédicale
              </span>
              <h1 className="text-2xl font-bold tracking-tight">
                ELISA 600 — Système de Maintenance
              </h1>
            </div>
            <p className="text-sky-200 text-sm mt-1">
              Suivi des interventions préventives, correctives et diagnostic du ventilateur médical
            </p>
          </div>
          <div className="text-right text-xs text-sky-200 bg-sky-800/60 px-4 py-2 rounded-lg border border-sky-700">
            <p className="font-semibold text-white">Équipement : Löwenstein ELISA 600</p>
            <p>Statut système : Opérationnel</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">Total Interventions</p>
            <p className="text-3xl font-bold text-slate-800 mt-1">{totalCount}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-l-amber-500 border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">En cours</p>
            <p className="text-3xl font-bold text-amber-600 mt-1">{activeCount}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-l-rose-500 border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">En attente pièce</p>
            <p className="text-3xl font-bold text-rose-600 mt-1">{pendingCount}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-l-emerald-500 border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">Résolues</p>
            <p className="text-3xl font-bold text-emerald-600 mt-1">{resolvedCount}</p>
          </div>
        </section>

        {/* Main Grid: Form + Checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* New Intervention Form */}
          <section className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">
              Nouvelle Fiche d&apos;Intervention
            </h2>
            <form onSubmit={handleAddRecord} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  N° de Série ELISA 600 *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: EL600-2025-109"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Service / Établissement
                </label>
                <input
                  type="text"
                  placeholder="Ex: Réanimation / Clinique..."
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Type de Maintenance
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as "Préventive" | "Corrective")}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Corrective">Corrective (Panne / Réparation)</option>
                  <option value="Préventive">Préventive (Contrôle / Calibration)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Statut Initial
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "En cours" | "Résolu" | "En attente pièce")
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="En cours">En cours</option>
                  <option value="En attente pièce">En attente pièce</option>
                  <option value="Résolu">Résolu</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Diagnostic / Description de l&apos;action *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Test d'étanchéité circuit patient, calibration capteur débit..."
                  value={issue}
                  onChange={(e) => setIssue(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Technicien Responsable
                </label>
                <input
                  type="text"
                  value={technician}
                  onChange={(e) => setTechnician(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full bg-sky-700 hover:bg-sky-800 text-white font-semibold py-2 px-4 rounded-lg text-sm transition cursor-pointer"
                >
                  + Enregistrer l&apos;intervention
                </button>
              </div>
            </form>
          </section>

          {/* Quick Technical Checklist */}
          <aside className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-3 border-b pb-2">
              Protocole Contrôle ELISA 600
            </h2>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 accent-sky-700" defaultChecked />
                <span>Vérification alimentation secteur & autonomie batterie interne</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 accent-sky-700" defaultChecked />
                <span>Test d&apos;étanchéité pneumatique (O2 / Air médical 3–6 bar)</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 accent-sky-700" />
                <span>Calibration de la cellule O2 et des capteurs de débit</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 accent-sky-700" />
                <span>Contrôle valve expiratoire et filtres bactériens</span>
              </li>
              <li className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 accent-sky-700" />
                <span>Validation des alarmes sonores et visuelles haute/basse pression</span>
              </li>
            </ul>
          </aside>
        </div>

        {/* Records Table */}
        <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
            <h2 className="text-lg font-bold text-slate-800">
              Historique des Interventions ({filteredRecords.length})
            </h2>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Rechercher N° série, service..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="Tous">Tous les statuts</option>
                <option value="En cours">En cours</option>
                <option value="En attente pièce">En attente pièce</option>
                <option value="Résolu">Résolu</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-4 font-semibold">N° Série</th>
                  <th className="py-3 px-4 font-semibold">Service</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Diagnostic / Action</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Statut (Cliquer)</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{rec.id}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{rec.serialNumber}</td>
                    <td className="py-3 px-4 text-slate-600">{rec.department}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          rec.type === "Préventive"
                            ? "bg-sky-100 text-sky-700"
                            : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {rec.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs">{rec.issue}</td>
                    <td className="py-3 px-4 text-slate-500 text-xs">{rec.date}</td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => toggleStatus(rec.id)}
                        title="Cliquer pour changer le statut"
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${
                          rec.status === "Résolu"
                            ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                            : rec.status === "En cours"
                            ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                            : "bg-rose-100 text-rose-700 hover:bg-rose-200"
                        }`}
                      >
                        {rec.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => deleteRecord(rec.id)}
                        className="text-rose-500 hover:text-rose-700 text-xs font-medium cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Aucune intervention trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
