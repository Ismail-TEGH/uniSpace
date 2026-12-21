import ApiResponse from '../utils/ApiResponse.js';
import * as catalogService from '../services/catalog.service.js';

// Thin: the validator already cleaned req.body and req.query; the service holds every rule.
export const searchSkills = async (req, res) => {
  const skills = await catalogService.searchSkills(req.query);
  res.status(200).json(new ApiResponse(200, { skills }, 'Skills'));
};

export const searchCourses = async (req, res) => {
  const courses = await catalogService.searchCourses(req.user.universityId, req.query);
  res.status(200).json(new ApiResponse(200, { courses }, 'Courses'));
};

// 201 when a new entry was made, 200 when the name or code already existed (the existing entry comes back).
export const createSkill = async (req, res) => {
  const { item, created } = await catalogService.createSkill(req.user.id, req.body);
  const status = created ? 201 : 200;
  res
    .status(status)
    .json(
      new ApiResponse(status, { skill: item }, created ? 'Skill added' : 'Skill already exists'),
    );
};

export const createCourse = async (req, res) => {
  const { item, created } = await catalogService.createCourse(
    req.user.id,
    req.user.universityId,
    req.body,
  );
  const status = created ? 201 : 200;
  res
    .status(status)
    .json(
      new ApiResponse(status, { course: item }, created ? 'Course added' : 'Course already exists'),
    );
};
