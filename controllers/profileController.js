const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Display student profile
const getStudentProfile = async (req, res) => {
  try {
    const user = await User.findById(req.session.user.id)
      .select("-password");

    if (!user) {
      return res.status(404).send("Student profile not found.");
    }

    res.render("student/profile", {
      title: "My Profile",
      user
    });

  } catch (error) {
    console.error("Get Profile Error:", error);
    res.status(500).send("Unable to load student profile.");
  }
};


const getEditProfile = async (req, res) => {
  try {
    const user = await User.findById(req.session.user.id)
      .select("-password");

    if (!user) {
      return res.status(404).send("Student not found.");
    }

    res.render("student/editProfile", {
      title: "Edit Profile",
      user
    });

  } catch (error) {
    console.error("Edit Profile Error:", error);
    res.status(500).send("Unable to open edit profile.");
  }
};


const updateStudentProfile = async (req, res) => {
  try {
    const { name, rollNumber } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).send("Name is required.");
    }

    if (name.trim().length < 2) {
      return res.status(400).send("Name must contain at least 2 characters.");
    }

    const user = await User.findById(req.session.user.id);

    if (!user) {
      return res.status(404).send("Student not found.");
    }

    user.name = name.trim();
    user.rollNumber = rollNumber ? rollNumber.trim() : null;

    await user.save();

    // Update session data too
    req.session.user.name = user.name;

    res.redirect("/student/profile");

  } catch (error) {
    console.error("Update Profile Error:", error);
    res.status(500).send("Unable to update profile.");
  }
};



const getChangePassword = (req, res) => {
  res.render("student/changePassword", {
    title: "Change Password"
  });
};


const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).send("All fields are required.");
    }

    if (newPassword.length < 8) {
      return res.status(400).send("New password must contain at least 8 characters.");
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).send("New passwords do not match.");
    }

    if (currentPassword === newPassword) {
      return res.status(400).send("New password must be different.");
    }

    const user = await User.findById(req.session.user.id);

    if (!user) {
      return res.status(404).send("Student not found.");
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isMatch) {
      return res.status(400).send("Current password is incorrect.");
    }

    user.password = await bcrypt.hash(newPassword, 12);

    await user.save();

    res.redirect("/student/profile");

  } catch (error) {
    console.error("Change Password Error:", error);
    res.status(500).send("Unable to change password.");
  }
};


module.exports = {
  getStudentProfile,
  getEditProfile,
  updateStudentProfile,
  getChangePassword,
  updatePassword
};
