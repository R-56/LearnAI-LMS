import { prisma } from "../config/prisma.js";

export const enrollInCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const course = await prisma.course.findUnique({
      where: { id: courseId }
    });

    if (!course || course.status !== "PUBLISHED") {
      return res.status(404).json({
        success: false,
        message: "Published course not found"
      });
    }

    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: req.user.id,
        courseId
      },
      include: {
        course: true
      }
    });

    return res.status(201).json({
      success: true,
      message: "Enrolled successfully",
      enrollment
    });

  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "You are already enrolled in this course"
      });
    }

    console.error("Enrollment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to enroll in course"
    });
  }
};

export const getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await prisma.enrollment.findMany({
      where: {
        studentId: req.user.id
      },
      include: {
        course: {
          include: {
            instructor: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        enrolledAt: "desc"
      }
    });

    return res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments
    });

  } catch (error) {
    console.error("Get enrollments error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch enrollments"
    });
  }
};
