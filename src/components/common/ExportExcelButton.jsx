// src/components/common/ExportExcelButton.jsx
import { FileSpreadsheet, RefreshCw } from "lucide-react";

const ExportExcelButton = ({ onClick, exporting, disabled }) => (
  <button
    type="button"
    title="Export list to Excel"
    onClick={onClick}
    disabled={exporting || disabled}
    className="group inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#16834f] bg-white px-3 text-[13px] font-semibold text-[#16834f] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#e9f7f0] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
  >
    {exporting ? <RefreshCw size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />}
    <span className="hidden sm:inline">{exporting ? "Exporting..." : "Export"}</span>
  </button>
);

export default ExportExcelButton;