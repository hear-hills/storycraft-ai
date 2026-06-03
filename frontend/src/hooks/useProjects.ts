// frontend/src/hooks/useProjects.ts

import { useState, useCallback, useEffect } from 'react';
import { api } from '@/services/api';
import { useAuth } from './useAuth';

interface Project {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  genre?: string;
  tags: string[];
  status: string;
  visibility: string;
  currentStage: string;
  totalWords: number;
  totalChapters: number;
  totalCharacters: number;
  completionPercentage: number;
  coverImageUrl?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  lastWrittenAt?: string;
}

interface ProjectListResponse {
  items: Project[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface UseProjectsReturn {
  projects: Project[];
  total: number;
  isLoading: boolean;
  error: string | null;
  currentProject: Project | null;
  fetchProjects: (params?: any) => Promise<void>;
  fetchProject: (id: string) => Promise<void>;
  createProject: (data: any) => Promise<Project>;
  updateProject: (id: string, data: any) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  addCollaborator: (projectId: string, email: string, role?: string) => Promise<void>;
  getProjectStats: (projectId: string, period?: string) => Promise<any>;
}

function normalizeProject(payload: any): Project {
  return {
    id: payload.id,
    title: payload.title,
    subtitle: payload.subtitle,
    description: payload.description,
    genre: payload.genre,
    tags: payload.tags || [],
    status: payload.status,
    visibility: payload.visibility,
    currentStage: payload.current_stage ?? payload.currentStage ?? 'inspiration',
    totalWords: payload.total_words ?? payload.totalWords ?? 0,
    totalChapters: payload.total_chapters ?? payload.totalChapters ?? 0,
    totalCharacters: payload.total_characters ?? payload.totalCharacters ?? 0,
    completionPercentage: payload.completion_percentage ?? payload.completionPercentage ?? 0,
    coverImageUrl: payload.cover_image_url ?? payload.coverImageUrl,
    ownerId: payload.owner_id ?? payload.ownerId ?? '',
    createdAt: payload.created_at ?? payload.createdAt ?? new Date().toISOString(),
    updatedAt: payload.updated_at ?? payload.updatedAt ?? new Date().toISOString(),
    lastWrittenAt: payload.last_written_at ?? payload.lastWrittenAt,
  };
}

export function useProjects(): UseProjectsReturn {
  const { isAuthenticated } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);

  const fetchProjects = useCallback(async (params?: any) => {
    if (!isAuthenticated) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.get<ProjectListResponse>('/projects', { params });
      setProjects((response.data.items || []).map(normalizeProject));
      setTotal(response.data.total);
    } catch (err: any) {
      setError(err.response?.data?.detail || '获取项目列表失败');
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  const fetchProject = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.get<Project>(`/projects/${id}`);
      const project = normalizeProject(response.data);
      setCurrentProject(project);
      return project;
    } catch (err: any) {
      setError(err.response?.data?.detail || '获取项目详情失败');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createProject = useCallback(async (data: any) => {
    setError(null);
    
    try {
      const response = await api.post<Project>('/projects', data);
      const project = normalizeProject(response.data);
      setProjects(prev => [project, ...prev]);
      return project;
    } catch (err: any) {
      setError(err.response?.data?.detail || '创建项目失败');
      throw err;
    }
  }, []);

  const updateProject = useCallback(async (id: string, data: any) => {
    setError(null);
    
    try {
      const response = await api.put<Project>(`/projects/${id}`, data);
      const project = normalizeProject(response.data);
      setProjects(prev => prev.map(p => p.id === id ? project : p));
      if (currentProject?.id === id) {
        setCurrentProject(project);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || '更新项目失败');
      throw err;
    }
  }, [currentProject]);

  const deleteProject = useCallback(async (id: string) => {
    setError(null);
    
    try {
      await api.delete(`/projects/${id}`);
      setProjects(prev => prev.filter(p => p.id !== id));
      if (currentProject?.id === id) {
        setCurrentProject(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || '删除项目失败');
      throw err;
    }
  }, [currentProject]);

  const addCollaborator = useCallback(async (
    projectId: string, 
    email: string, 
    role: string = 'editor'
  ) => {
    setError(null);
    
    try {
      await api.post(`/projects/${projectId}/collaborators`, { email, role });
    } catch (err: any) {
      setError(err.response?.data?.detail || '添加协作者失败');
      throw err;
    }
  }, []);

  const getProjectStats = useCallback(async (projectId: string, period: string = 'weekly') => {
    try {
      const response = await api.get(`/projects/${projectId}/stats`, {
        params: { period }
      });
      return response.data;
    } catch (err: any) {
      setError(err.response?.data?.detail || '获取统计数据失败');
      return null;
    }
  }, []);

  return {
    projects,
    total,
    isLoading,
    error,
    currentProject,
    fetchProjects,
    fetchProject,
    createProject,
    updateProject,
    deleteProject,
    addCollaborator,
    getProjectStats,
  };
}