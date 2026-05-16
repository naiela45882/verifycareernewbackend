const express = require("express");

const router = express.Router();

const CommunityPost = require("../models/CommunityPost");


// CREATE POST
router.post("/create", async (req, res) => {

  try {

    const {
      title,
      category,
      content,
      anonymous,
    } = req.body;

    const newPost =
      await CommunityPost.create({
        title,
        category,
        content,
        anonymous,
      });

    res.status(201).json(newPost);

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: "Failed to create post",
    });
  }
});


// GET ALL POSTS
router.get("/all", async (req, res) => {

  try {

    const posts =
      await CommunityPost.find()
        .sort({ createdAt: -1 });

    res.json(posts);

  } catch (error) {

    res.status(500).json({
      message: "Failed to fetch posts",
    });
  }
});

module.exports = router;