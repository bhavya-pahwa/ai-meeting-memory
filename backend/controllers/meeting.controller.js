const path = require('path');
const fs = require('fs');
const Meeting = require('../models/Meeting');
const { processMeeting } = require('../ai/pipeline.service');
const { deleteMeetingEmbeddings } = require('../ai/embeddings.service');
const { getFileFormat } = require('../middleware/upload.middleware');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

/**
 * Upload meeting file and kick off processing pipeline
 */
const uploadMeeting = async (req, res, next) => {
  try {
    if (!req.file) {
      return errorResponse(res, 'No file uploaded.', 400);
    }

    const { title, description, date } = req.body;
    const format = getFileFormat(req.file.mimetype);

    // Create meeting record
    const meeting = await Meeting.create({
      userId: req.userId,
      title: title.trim(),
      description: description?.trim() || '',
      date: date ? new Date(date) : new Date(),
      status: 'uploading',
      processingProgress: 5,
      file: {
        originalName: req.file.originalname,
        storedName: req.file.filename,
        path: req.file.path,
        mimeType: req.file.mimetype,
        size: req.file.size,
        format,
      },
    });

    logger.info(`Meeting created: ${meeting._id} - "${title}" for user ${req.userId}`);

    // Respond immediately — process in background
    res.status(202).json({
      success: true,
      message: 'Meeting uploaded. Processing started.',
      data: {
        meetingId: meeting._id,
        status: 'transcribing',
        estimatedTime: '2-5 minutes',
      },
    });

    // Background processing (non-blocking)
    processMeeting(meeting._id).catch(err => {
      logger.error(`Background pipeline error for meeting ${meeting._id}:`, err.message);
    });

  } catch (error) {
    // Clean up uploaded file on error
    if (req.file?.path) {
      fs.unlink(req.file.path, () => {});
    }
    next(error);
  }
};

/**
 * Get paginated list of meetings for user
 */
const getMeetings = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      archived = 'false',
    } = req.query;

    const query = {
      userId: req.userId,
      isArchived: archived === 'true',
    };

    if (status) query.status = status;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { 'transcript.fullText': { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [meetings, total] = await Promise.all([
      Meeting.find(query)
        .select('-transcript.segments -transcript.fullText -embeddings.chromaIds')
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Meeting.countDocuments(query),
    ]);

    return paginatedResponse(
      res,
      meetings,
      {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
      'Meetings retrieved'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get single meeting by ID
 */
const getMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findOne({
      _id: req.params.id,
      userId: req.userId,
    }).lean({ virtuals: true });

    if (!meeting) {
      return errorResponse(res, 'Meeting not found.', 404);
    }

    return successResponse(res, { meeting });
  } catch (error) {
    next(error);
  }
};

/**
 * Get processing status of a meeting
 */
const getMeetingStatus = async (req, res, next) => {
  try {
    const meeting = await Meeting.findOne(
      { _id: req.params.id, userId: req.userId },
      'status processingProgress processingError title'
    );

    if (!meeting) {
      return errorResponse(res, 'Meeting not found.', 404);
    }

    return successResponse(res, {
      status: meeting.status,
      progress: meeting.processingProgress,
      error: meeting.processingError,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update meeting metadata
 */
const updateMeeting = async (req, res, next) => {
  try {
    const { title, description, tags, isStarred, isArchived } = req.body;
    const updates = {};

    if (title !== undefined) updates.title = title.trim();
    if (description !== undefined) updates.description = description.trim();
    if (tags !== undefined) updates.tags = tags;
    if (isStarred !== undefined) updates.isStarred = isStarred;
    if (isArchived !== undefined) updates.isArchived = isArchived;

    const meeting = await Meeting.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      updates,
      { new: true, runValidators: true }
    );

    if (!meeting) {
      return errorResponse(res, 'Meeting not found.', 404);
    }

    return successResponse(res, { meeting }, 'Meeting updated');
  } catch (error) {
    next(error);
  }
};

/**
 * Update action item status
 */
const updateActionItem = async (req, res, next) => {
  try {
    const { id, actionItemId } = req.params;
    const { status, assignee, deadline, priority } = req.body;

    const updateFields = {};
    if (status) updateFields['analysis.actionItems.$[item].status'] = status;
    if (assignee) updateFields['analysis.actionItems.$[item].assignee'] = assignee;
    if (deadline !== undefined) updateFields['analysis.actionItems.$[item].deadline'] = deadline;
    if (priority) updateFields['analysis.actionItems.$[item].priority'] = priority;

    const meeting = await Meeting.findOneAndUpdate(
      { _id: id, userId: req.userId },
      { $set: updateFields },
      {
        new: true,
        arrayFilters: [{ 'item.id': actionItemId }],
      }
    );

    if (!meeting) {
      return errorResponse(res, 'Meeting or action item not found.', 404);
    }

    const actionItem = meeting.analysis.actionItems.find(a => a.id === actionItemId);
    return successResponse(res, { actionItem }, 'Action item updated');
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a meeting and its embeddings
 */
const deleteMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!meeting) {
      return errorResponse(res, 'Meeting not found.', 404);
    }

    // Delete file
    if (meeting.file?.path && fs.existsSync(meeting.file.path)) {
      fs.unlink(meeting.file.path, (err) => {
        if (err) logger.error('Failed to delete file:', err.message);
      });
    }

    // Delete ChromaDB embeddings
    if (meeting.embeddings?.chromaIds?.length) {
      await deleteMeetingEmbeddings(meeting.embeddings.chromaIds);
    }

    logger.info(`Meeting deleted: ${meeting._id}`);
    return successResponse(res, null, 'Meeting deleted successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Re-process a failed meeting
 */
const reprocessMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!meeting) return errorResponse(res, 'Meeting not found.', 404);
    if (meeting.status === 'completed') return errorResponse(res, 'Meeting already processed.', 400);

    await Meeting.findByIdAndUpdate(req.params.id, {
      status: 'transcribing',
      processingProgress: 5,
      processingError: null,
    });

    res.json({ success: true, message: 'Reprocessing started.' });

    processMeeting(meeting._id).catch(err => {
      logger.error(`Reprocessing failed for ${meeting._id}:`, err.message);
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadMeeting,
  getMeetings,
  getMeeting,
  getMeetingStatus,
  updateMeeting,
  updateActionItem,
  deleteMeeting,
  reprocessMeeting,
};
