import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, Edit3, Calendar, Image, Clock } from 'lucide-react'
import { listProjects, deleteProject } from '@/utils/db'
import { useProjectStore } from '@/store/useProjectStore'
import type { Project } from '@/types'

interface ProjectListItem {
  id: string
  name: string
  width: number
  height: number
  thumbnail?: string
  updatedAt: number
  frameCount: number
}

export const ProjectListPage: React.FC = () => {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { createProject, openProject, loadProjects, projects: storeProjects } = useProjectStore()

  const loadProjectsData = async () => {
    setIsLoading(true)
    try {
      await loadProjects()
      const projectList = await listProjects()
      setProjects(projectList)
    } catch (error) {
      console.error('Failed to load projects:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadProjectsData()
  }, [])

  const handleCreateProject = async () => {
    const project = await createProject({
      name: `新项目 ${projects.length + 1}`,
      width: 32,
      height: 32
    })
    navigate(`/project/${project.id}`)
  }

  const handleOpenProject = async (projectId: string) => {
    try {
      await openProject(projectId)
      navigate(`/project/${projectId}`)
    } catch (error) {
      console.error('Failed to load project:', error)
    }
  }

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string, projectName: string) => {
    e.stopPropagation()
    if (window.confirm(`确定要删除项目 "${projectName}" 吗？此操作不可撤销。`)) {
      try {
        await deleteProject(projectId)
        setProjects(prev => prev.filter(p => p.id !== projectId))
      } catch (error) {
        console.error('Failed to delete project:', error)
      }
    }
  }

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#1a1d24] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#6c5ce7] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#1a1d24] text-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Press Start 2P', monospace" }}>
              <span className="text-[#6c5ce7]">像素</span>艺术工作室
            </h1>
            <p className="text-gray-400">专业级像素绘画与逐帧动画创作工具</p>
          </div>
          <button
            onClick={handleCreateProject}
            className="flex items-center gap-2 px-6 py-3 bg-[#6c5ce7] hover:bg-[#5a4fcf] rounded-lg font-medium transition-colors"
          >
            <Plus size={20} />
            新建项目
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-24 h-24 mx-auto mb-6 bg-[#2a2d34] rounded-full flex items-center justify-center">
              <Image size={48} className="text-[#6c5ce7]" />
            </div>
            <h2 className="text-xl font-medium mb-2">还没有项目</h2>
            <p className="text-gray-400 mb-6">创建你的第一个像素艺术项目吧！</p>
            <button
              onClick={handleCreateProject}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#6c5ce7] hover:bg-[#5a4fcf] rounded-lg font-medium transition-colors"
            >
              <Plus size={20} />
              创建项目
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {projects.map((project) => (
              <div
                key={project.id}
                onClick={() => handleOpenProject(project.id)}
                className="bg-[#2a2d34] rounded-xl overflow-hidden cursor-pointer hover:ring-2 hover:ring-[#6c5ce7] transition-all group"
              >
                <div className="aspect-square bg-[#1a1d24] relative overflow-hidden">
                  {project.thumbnail ? (
                    <img
                      src={project.thumbnail}
                      alt={project.name}
                      className="w-full h-full object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-4xl text-[#6c5ce7]">{project.width}×{project.height}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    <button
                      className="p-3 bg-[#6c5ce7] rounded-full hover:bg-[#5a4fcf] transition-colors"
                      title="编辑"
                    >
                      <Edit3 size={20} />
                    </button>
                    <button
                      onClick={(e) => handleDeleteProject(e, project.id, project.name)}
                      className="p-3 bg-red-500 rounded-full hover:bg-red-600 transition-colors"
                      title="删除"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-medium mb-2 truncate">{project.name}</h3>
                  <div className="flex items-center gap-4 text-sm text-gray-400">
                    <span className="flex items-center gap-1">
                      <Image size={14} />
                      {project.width}×{project.height}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={14} />
                      {project.frameCount}帧
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                    <Calendar size={12} />
                    {formatDate(project.updatedAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-12 text-center text-gray-500 text-sm">
          <p>快捷键提示：Ctrl+Z 撤销 | Ctrl+Y 重做 | B 铅笔 | E 橡皮 | G 油漆桶 | Space 播放/暂停</p>
        </div>
      </div>
    </div>
  )
}
