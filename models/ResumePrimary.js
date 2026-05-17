const mongoose = require("mongoose");
const { DEFAULT_STRUCTURED } = require("../schemas/resumeStructured.schema");

const linkSchema = new mongoose.Schema(
  { label: String, url: String },
  { _id: false }
);

const contactSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    location: { type: String, default: "" },
    links: { type: [linkSchema], default: [] },
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, default: "" },
    title: { type: String, default: "" },
    location: { type: String, default: "" },
    startDate: { type: String, default: "" },
    endDate: { type: String, default: "" },
    current: { type: Boolean, default: false },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const educationSchema = new mongoose.Schema(
  {
    school: { type: String, default: "" },
    degree: { type: String, default: "" },
    field: { type: String, default: "" },
    startDate: { type: String, default: "" },
    endDate: { type: String, default: "" },
    details: { type: String, default: "" },
  },
  { _id: false }
);

const skillCategorySchema = new mongoose.Schema(
  {
    name: { type: String, default: "Skills" },
    items: { type: [String], default: [] },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    url: { type: String, default: "" },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    issuer: { type: String, default: "" },
    date: { type: String, default: "" },
  },
  { _id: false }
);

const customSectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "" },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const structuredSchema = new mongoose.Schema(
  {
    contact: { type: contactSchema, default: () => ({ ...DEFAULT_STRUCTURED.contact }) },
    summary: { type: String, default: "" },
    experience: { type: [experienceSchema], default: [] },
    education: { type: [educationSchema], default: [] },
    skills: {
      categories: { type: [skillCategorySchema], default: () => [{ name: "Skills", items: [] }] },
    },
    projects: { type: [projectSchema], default: [] },
    certifications: { type: [certificationSchema], default: [] },
    customSections: { type: [customSectionSchema], default: [] },
  },
  { _id: false }
);

const resumePrimarySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    text: {
      type: String,
      default: "",
      trim: true,
    },
    structured: {
      type: structuredSchema,
      default: () => JSON.parse(JSON.stringify(DEFAULT_STRUCTURED)),
    },
    selectedTemplateId: {
      type: String,
      default: "classic",
    },
    lastAtsScore: {
      type: Number,
      default: null,
    },
    lastAtsReport: {
      score: { type: Number, default: null },
      mode: { type: String, default: null },
      breakdown: { type: mongoose.Schema.Types.Mixed, default: null },
      updatedAt: { type: Date, default: null },
    },
    parseSource: {
      type: String,
      enum: ["manual", "paste", "pdf", "docx", "image", "cvparse"],
      default: "manual",
    },
  },
  {
    timestamps: true,
  }
);

module.exports =
  mongoose.models.ResumePrimary ||
  mongoose.model("ResumePrimary", resumePrimarySchema);
