"use client";

import { useMemo, useState } from "react";
import { Copy, Download, FileJson, Image as ImageIcon, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { generateStaticSvg } from "@/lib/diagram-generator";
import { DatabaseSchema } from "@/lib/types";

interface DiagramExporterProps {
  schema: DatabaseSchema;
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function encodeSharePayload(schema: DatabaseSchema) {
  const json = JSON.stringify(schema);
  return btoa(unescape(encodeURIComponent(json)));
}

export function decodeSharedSchema(value: string) {
  try {
    const decoded = decodeURIComponent(escape(atob(value)));
    return JSON.parse(decoded) as DatabaseSchema;
  } catch {
    return null;
  }
}

export function DiagramExporter({ schema }: DiagramExporterProps) {
  const [message, setMessage] = useState<string | null>(null);
  const svg = useMemo(() => generateStaticSvg(schema), [schema]);

  async function exportSvg() {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(`${schema.databaseName}-schema.svg`, blob);
    setMessage("SVG export ready. Use this for design docs and architecture reviews.");
  }

  async function exportPng() {
    const image = new Image();
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      if (!context) {
        setMessage("PNG export failed because browser canvas is unavailable.");
        return;
      }

      context.fillStyle = "#0d1117";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);

      canvas.toBlob((blob) => {
        if (!blob) {
          setMessage("PNG export failed because image encoding did not complete.");
          return;
        }

        downloadBlob(`${schema.databaseName}-schema.png`, blob);
        setMessage("PNG export complete.");
      }, "image/png");

      URL.revokeObjectURL(url);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      setMessage("PNG export failed while loading generated SVG.");
    };

    image.src = url;
  }

  async function exportJson() {
    const blob = new Blob([JSON.stringify(schema, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    downloadBlob(`${schema.databaseName}-schema.json`, blob);
    setMessage("JSON export complete.");
  }

  async function copyShareLink() {
    const encoded = encodeSharePayload(schema);
    const url = `${window.location.origin}/dashboard?schema=${encodeURIComponent(encoded)}`;
    await navigator.clipboard.writeText(url);
    setMessage("Share link copied. Anyone with dashboard access can load this diagram instantly.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export and Share</CardTitle>
        <CardDescription>
          Download architecture artifacts or copy a share link for teammates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={exportSvg}>
            <Download className="h-4 w-4" />
            Export SVG
          </Button>
          <Button type="button" variant="outline" onClick={exportPng}>
            <ImageIcon className="h-4 w-4" />
            Export PNG
          </Button>
          <Button type="button" variant="outline" onClick={exportJson}>
            <FileJson className="h-4 w-4" />
            Export JSON
          </Button>
          <Button type="button" onClick={copyShareLink}>
            <Share2 className="h-4 w-4" />
            Copy Share Link
          </Button>
        </div>
        {message ? (
          <p className="rounded-md border border-[#30363d] bg-[#0d1117] px-3 py-2 text-sm text-[#8b949e]">
            <Copy className="mr-2 inline h-4 w-4 text-[#79c0ff]" />
            {message}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
