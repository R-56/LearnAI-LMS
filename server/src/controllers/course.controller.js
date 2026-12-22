import { prisma } from "../config/prisma.js";
import {
  createCourseSchema,
  updateCourseSchema
} from "../validators/course.validators.js";

export const createCourse = async (req, res) => {
  try {
    const validation = createCourseSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid course details",
        errors: validation.error.flatten()
      });
    }

    const course = await prisma.course.create({
      data: {
        ...validation.data,
        instructorId: req.user.id,
        status: "DRAFT"
      }
    });

    return res.status(201).json({
      success: true,
      message: "Course created successfully",
      course
    });
  } catch (error) {
    console.error("Create course error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create course"
    });
  }
};

export const updateCourse = async (req, res) => {
  try {
    const validation = updateCourseSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid course details",
        errors: validation.error.flatten()
      });
    }

    const course = await prisma.course.findUnique({
      where: { id: req.params.id }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    if (course.instructorId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot edit another instructor's course"
      });
    }

    const updatedCourse = await prisma.course.update({
      where: { id: req.params.id },
      data: validation.data
    });

    return res.status(200).json({
      success: true,
      message: "Course updated successfully",
      course: updatedCourse
    });
  } catch (error) {
    console.error("Update course error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update course"
    });
  }
};

export const publishCourse = async (req, res) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.id }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    if (course.instructorId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot publish another instructor's course"
      });
    }

    const updatedCourse = await prisma.course.update({
      where: { id: req.params.id },
      data: { status: "PUBLISHED" }
    });

    return res.status(200).json({
      success: true,
      message: "Course published successfully",
      course: updatedCourse
    });
  } catch (error) {
    console.error("Publish course error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to publish course"
    });
  }
};

export const unpublishCourse = async (req, res) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.id }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    if (course.instructorId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot unpublish another instructor's course"
      });
    }

    const updatedCourse = await prisma.course.update({
      where: { id: req.params.id },
      data: { status: "DRAFT" }
    });

    return res.status(200).json({
      success: true,
      message: "Course unpublished successfully",
      course: updatedCourse
    });
  } catch (error) {
    console.error("Unpublish course error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to unpublish course"
    });
  }
};

export const getPublishedCourses = async (req, res) => {
  try {
    const courses = await prisma.course.findMany({
      where: { status: "PUBLISHED" },
      include: {
        instructor: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            enrollments: true,
            materials: true,
            quizzes: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return res.status(200).json({
      success: true,
      count: courses.length,
      courses
    });
  } catch (error) {
    console.error("Get courses error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch courses"
    });
  }
};

export const getCourseById = async (req, res) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.id },
      include: {
        instructor: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            enrollments: true,
            materials: true,
            quizzes: true
          }
        }
      }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    const isOwner = course.instructorId === req.user.id;

    if (course.status !== "PUBLISHED" && !isOwner) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      course
    });
  } catch (error) {
    console.error("Get course error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch course"
    });
  }
};

export const getMyCourses = async (req, res) => {
  try {
    const courses = await prisma.course.findMany({
      where: {
        instructorId: req.user.id
      },
      include: {
        _count: {
          select: {
            enrollments: true,
            materials: true,
            quizzes: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return res.status(200).json({
      success: true,
      count: courses.length,
      courses
    });
  } catch (error) {
    console.error("Get instructor courses error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your courses"
    });
  }
};
