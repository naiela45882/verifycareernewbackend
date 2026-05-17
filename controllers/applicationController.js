const { Application, STATUS_VALUES } = require("../models/application");
const { generateApplicationInsights } = require("../utils/applicationInsightsPlaceholder");

function formatApplication(doc) {
  return {
    id: doc._id,
    jobTitle: doc.jobTitle,
    companyName: doc.companyName,
    jobLink: doc.jobLink,
    jobDescription: doc.jobDescription,
    status: doc.status,
    appliedDate: doc.appliedDate,
    notes: doc.notes,
    resumeVersionUsed: doc.resumeVersionUsed,
    jobPostingText: doc.jobPostingText,
    autoInsights: doc.autoInsights,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function parseAppliedDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

exports.createApplication = async (req, res) => {
  try {
    const {
      jobTitle,
      companyName,
      jobLink,
      jobDescription,
      status,
      appliedDate,
      notes,
      resumeVersionUsed,
      jobPostingText,
    } = req.body;

    if (!jobTitle?.trim() || !companyName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Job title and company name are required",
      });
    }

    const nextStatus = STATUS_VALUES.includes(status) ? status : "Saved";

    const application = await Application.create({
      userId: req.user._id,
      jobTitle: jobTitle.trim(),
      companyName: companyName.trim(),
      jobLink: jobLink?.trim() || "",
      jobDescription: jobDescription || "",
      status: nextStatus,
      appliedDate: parseAppliedDate(appliedDate),
      notes: notes || "",
      resumeVersionUsed: resumeVersionUsed?.trim() || "",
      jobPostingText: jobPostingText || "",
      autoInsights: "",
    });

    application.autoInsights = generateApplicationInsights(application);
    await application.save();

    return res.status(201).json({
      success: true,
      application: formatApplication(application),
    });
  } catch (err) {
    console.error("createApplication:", err);
    return res.status(500).json({ success: false, message: "Failed to create application" });
  }
};

exports.listApplications = async (req, res) => {
  try {
    const { status, search, sort } = req.query;
    const filter = { userId: req.user._id };

    if (status && STATUS_VALUES.includes(status)) {
      filter.status = status;
    }

    if (search?.trim()) {
      const term = search.trim();
      filter.$or = [
        { companyName: { $regex: term, $options: "i" } },
        { jobTitle: { $regex: term, $options: "i" } },
      ];
    }

    const sortKey = sort === "date-asc" ? { appliedDate: 1, updatedAt: 1 } : { appliedDate: -1, updatedAt: -1 };

    const applications = await Application.find(filter).sort(sortKey).lean();

    return res.json({
      success: true,
      applications: applications.map(formatApplication),
    });
  } catch (err) {
    console.error("listApplications:", err);
    return res.status(500).json({ success: false, message: "Failed to load applications" });
  }
};

exports.getApplication = async (req, res) => {
  try {
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    return res.json({
      success: true,
      application: formatApplication(application),
    });
  } catch (err) {
    console.error("getApplication:", err);
    return res.status(500).json({ success: false, message: "Failed to load application" });
  }
};

exports.updateApplication = async (req, res) => {
  try {
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    const fields = [
      "jobTitle",
      "companyName",
      "jobLink",
      "jobDescription",
      "status",
      "appliedDate",
      "notes",
      "resumeVersionUsed",
      "jobPostingText",
    ];

    fields.forEach((field) => {
      if (req.body[field] === undefined) return;
      if (field === "status") {
        if (STATUS_VALUES.includes(req.body.status)) {
          application.status = req.body.status;
        }
        return;
      }
      if (field === "appliedDate") {
        application.appliedDate = parseAppliedDate(req.body.appliedDate);
        return;
      }
      if (typeof req.body[field] === "string") {
        application[field] = req.body[field].trim?.() ?? req.body[field];
      } else {
        application[field] = req.body[field];
      }
    });

    if (req.body.regenerateInsights) {
      application.autoInsights = generateApplicationInsights(application);
    }

    await application.save();

    return res.json({
      success: true,
      application: formatApplication(application),
    });
  } catch (err) {
    console.error("updateApplication:", err);
    return res.status(500).json({ success: false, message: "Failed to update application" });
  }
};

exports.deleteApplication = async (req, res) => {
  try {
    const result = await Application.deleteOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!result.deletedCount) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("deleteApplication:", err);
    return res.status(500).json({ success: false, message: "Failed to delete application" });
  }
};
