import React from "react";
import PhotoSignThumbTool from "./PhotoSignThumbTool";
import ZipCreator from "./tools/ZipCreator.jsx";
import ZipExtractor from "./tools/ZipExtractor.jsx";
import PdfToWord from "./tools/PdfToWord.jsx";
import ImageLayoutTool from "./tools/ImageLayoutTool.jsx";
import NameDatePhoto from "./tools/NameDatePhoto.jsx";
import SmartIdMaker from "./tools/SmartIdMaker.jsx";
import BlurRedact from "./tools/BlurRedact.jsx";
import OmrGenerator from "./tools/OmrGenerator.jsx";
import PdfFormMaker from "./tools/PdfFormMaker.jsx";
import ResumeMaker from "./tools/ResumeMaker.jsx";
import QrMaker from "./tools/QrMaker.jsx";
import PdfWatermarkStudio from "./tools/PdfWatermarkStudio.jsx";
import PrintableDocument from "./tools/PrintableDocument.jsx";
import NotebookPaperMaker from "./tools/NotebookPaperMaker.jsx";
import TypingMaster from "./tools/TypingMaster.jsx";

import Calculator from "./tools/Calculator.jsx";
import Unavailable from "./tools/Unavailable.jsx";
import ExternalDependency from "./tools/ExternalDependency.jsx";
import { SmartPhotoStudio, ExamReadyStudio } from "./tools/SmartStudios.jsx";
export default function MasterExtraTools({ kind, go }) {
  if (kind === "qr-maker") return <QrMaker />;
  if (kind === "exam-document") return <PrintableDocument />;
  if (kind === "pdf-watermark") return <PdfWatermarkStudio />;
  if (kind === "smart-photo-studio") return <SmartPhotoStudio />;
  if (kind === "exam-ready") return <ExamReadyStudio go={go} />;
  if (kind === "photo-sign-thumb") return <PhotoSignThumbTool />;
  if (kind === "zip-create") return <ZipCreator />;
  if (kind === "zip-extract") return <ZipExtractor />;
  if (kind === "paper-cover") return <NotebookPaperMaker />;
  if (kind === "pdf-to-word") return <PdfToWord />;
  if (["photo-joiner", "four-photo", "image-collection"].includes(kind))
    return <ImageLayoutTool kind={kind} />;
  if (kind === "name-date-photo") return <NameDatePhoto />;
  if (kind === "smart-id-maker") return <SmartIdMaker />;
  if (kind === "blur-redact") return <BlurRedact />;
  if (kind === "omr-generator") return <OmrGenerator />;
  if (kind === "resume-maker") return <ResumeMaker />;
  if (["custom-pdf", "paper-cover"].includes(kind))
    return <PdfFormMaker kind={kind} />;
  if (kind === "typing-master") return <TypingMaster />;
  if (
    ["age-calculator", "basic-calculator", "interest-calculator"].includes(kind)
  )
    return <Calculator kind={kind} />;
  if (["pdf-password", "youtube-helper"].includes(kind))
    return <Unavailable kind={kind} />;
  return <ExternalDependency kind={kind} />;
}
