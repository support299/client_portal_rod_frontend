import { File, FileCode, FileSpreadsheet, FileText, Presentation } from 'lucide-react'

// Keyed by the API's file_type label
const icons = {
  PDF: FileText,
  Word: FileText,
  Text: FileText,
  'Google Doc': FileText,
  Excel: FileSpreadsheet,
  CSV: FileSpreadsheet,
  'Google Sheet': FileSpreadsheet,
  XML: FileCode,
  PowerPoint: Presentation,
  'Google Slides': Presentation,
}

export default function ResourceFileIcon({ fileType, className = 'h-5 w-5' }) {
  const Icon = icons[fileType] ?? File
  return <Icon className={className} />
}
