const express = require("express");
const auth = require("../middleware/auth");
const applicationController = require("../controllers/applicationController");

const router = express.Router();

router.post("/", auth, applicationController.createApplication);
router.get("/", auth, applicationController.listApplications);
router.get("/:id", auth, applicationController.getApplication);
router.put("/:id", auth, applicationController.updateApplication);
router.delete("/:id", auth, applicationController.deleteApplication);

module.exports = router;
