import ApiResponse from '../utils/ApiResponse.js';
import * as profileService from '../services/profile.service.js';

// Thin: the profile is always the token's own, so no id is read from the request.
export const getMyProfile = async (req, res) => {
  const data = await profileService.getProfile(req.user.id, req.user.universityId);
  res.status(200).json(new ApiResponse(200, data, 'Profile'));
};

export const getPictureUploadUrl = async (req, res) => {
  const data = await profileService.createPictureUpload(req.user.id, req.body);
  res.status(200).json(new ApiResponse(200, data, 'Upload URL'));
};

export const saveMyProfile = async (req, res) => {
  const data = await profileService.saveProfile(req.user.id, req.user.universityId, req.body);
  res.status(200).json(new ApiResponse(200, data, 'Profile saved'));
};
