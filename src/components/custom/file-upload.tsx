import { useState, useRef } from 'react';
import { Button } from '../ui/button';
import { FileIcon, CrossIcon } from './icons';
import { toast } from 'sonner';

interface UploadedFile {
  file: File;
  id: string;
}

interface FileUploadProps {
  onFilesChange?: (files: File[]) => void;
}

export const FileUpload = ({ onFilesChange }: FileUploadProps) => {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const pdfFiles: UploadedFile[] = [];
    const invalidFiles: string[] = [];

    Array.from(files).forEach((file) => {
      if (file.type === 'application/pdf') {
        pdfFiles.push({
          file,
          id: `${Date.now()}-${Math.random()}`,
        });
      } else {
        invalidFiles.push(file.name);
      }
    });

    if (invalidFiles.length > 0) {
      toast.error(`Only PDF files are allowed. Rejected: ${invalidFiles.join(', ')}`);
    }

    if (pdfFiles.length > 0) {
      const newFiles = [...uploadedFiles, ...pdfFiles];
      setUploadedFiles(newFiles);
      onFilesChange?.(newFiles.map((f) => f.file));
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (id: string) => {
    const newFiles = uploadedFiles.filter((f) => f.id !== id);
    setUploadedFiles(newFiles);
    onFilesChange?.(newFiles.map((f) => f.file));
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  if (uploadedFiles.length === 0) {
    return (
      <div className="w-full">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleButtonClick}
          className="w-full border-dashed border-2 hover:bg-muted/50 transition-colors"
        >
          <FileIcon size={20} />
          <span className="text-base">Upload PDF files</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />
      <div className="flex flex-wrap gap-2">
        {uploadedFiles.map((uploadedFile) => (
          <div
            key={uploadedFile.id}
            className="flex items-center gap-2 px-4 py-3 bg-muted rounded-lg border border-border"
          >
            <FileIcon size={18} />
            <span className="text-base truncate max-w-[200px]">
              {uploadedFile.file.name}
            </span>
            <button
              type="button"
              onClick={() => handleRemoveFile(uploadedFile.id)}
              className="ml-1 hover:bg-accent rounded p-1 transition-colors"
              aria-label="Remove file"
            >
              <CrossIcon size={16} />
            </button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={handleButtonClick}
          className="border-dashed border-2 hover:bg-muted/50 transition-colors"
        >
          <FileIcon size={20} />
          <span className="text-base">Add more</span>
        </Button>
      </div>
    </div>
  );
};

