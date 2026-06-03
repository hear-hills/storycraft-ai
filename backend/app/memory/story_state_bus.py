# backend/app/memory/story_state_bus.py

import json
from typing import Dict, List, Optional, Any
from datetime import datetime
from pathlib import Path
import chromadb
from neo4j import AsyncGraphDatabase

class StoryStateBus:
    """故事状态总线 - 所有Agent的共享记忆中心"""
    
    def __init__(self, chroma_url: str, neo4j_uri: str, neo4j_user: str, neo4j_password: str):
        # 向量数据库（本地持久化，避免进程重启后数据丢失）
        storage_dir = Path(__file__).resolve().parents[2] / ".storycraft_chroma"
        storage_dir.mkdir(parents=True, exist_ok=True)
        self.chroma_client = chromadb.PersistentClient(path=str(storage_dir))

        # Neo4j 暂不可用时置为 None，避免启动失败
        self.neo4j_driver = None
        
        # 确保集合存在
        self._init_collections()
    
    def _init_collections(self):
        """初始化ChromaDB集合"""
        self.characters_collection = self.chroma_client.get_or_create_collection("characters")
        self.plots_collection = self.chroma_client.get_or_create_collection("plots")
        self.world_settings_collection = self.chroma_client.get_or_create_collection("world_settings")
        self.chapters_collection = self.chroma_client.get_or_create_collection("chapters")
        self.foreshadowings_collection = self.chroma_client.get_or_create_collection("foreshadowings")
        self.inspiration_collection = self.chroma_client.get_or_create_collection("inspiration_cards")

    async def save_inspiration_card(self, project_id: str, card_data: Dict) -> str:
        """保存灵感卡片"""
        card_id = card_data.get("id") or f"card_{datetime.now().timestamp()}"
        merged = {**card_data, "id": card_id}
        self.inspiration_collection.upsert(
            ids=[card_id],
            documents=[json.dumps(merged, ensure_ascii=False)],
            metadatas=[
                {
                    "project_id": project_id,
                    "title": str(merged.get("title", ""))[:200],
                    "category": str(merged.get("category", "hook"))[:50],
                }
            ],
        )
        return card_id

    async def get_inspiration_cards(self, project_id: str) -> List[Dict]:
        """获取项目灵感卡片"""
        results = self.inspiration_collection.get(where={"project_id": project_id})
        return [json.loads(doc) for doc in results.get("documents", [])]

    async def delete_inspiration_card(self, card_id: str):
        """删除灵感卡片"""
        self.inspiration_collection.delete(ids=[card_id])

    async def update_inspiration_card(self, card_id: str, card_data: Dict):
        """更新灵感卡片"""
        existing = self.inspiration_collection.get(ids=[card_id])
        if not existing.get("documents"):
            return

        current = json.loads(existing["documents"][0])
        merged = {**current, **card_data, "id": card_id}
        metadata = existing.get("metadatas", [{}])[0] if existing.get("metadatas") else {}
        self.inspiration_collection.upsert(
            ids=[card_id],
            documents=[json.dumps(merged, ensure_ascii=False)],
            metadatas=[metadata],
        )
    
    # ========== 人物相关 ==========
    
    async def save_character(self, project_id: str, character_data: Dict) -> str:
        """保存人物设定"""
        char_id = character_data.get("id") or f"char_{datetime.now().timestamp()}"
        merged = {**character_data, "id": char_id}
        
        # 存入向量数据库
        self.characters_collection.add(
            ids=[char_id],
            documents=[json.dumps(merged, ensure_ascii=False)],
            metadatas=[{
                "project_id": project_id,
                "name": merged.get("name", ""),
                "type": merged.get("type", merged.get("role", "protagonist")),
            }]
        )
        
        # 存入图数据库（创建节点和关系）
        if self.neo4j_driver is not None:
         async with self.neo4j_driver.session() as session:
            await session.run("""
                MERGE (c:Character {id: $id, project_id: $project_id})
                SET c.name = $name,
                    c.data = $data,
                    c.updated_at = datetime()
            """, id=char_id, project_id=project_id, 
                name=merged.get("name"), 
                data=json.dumps(merged, ensure_ascii=False))
        
        return char_id
    
    async def get_character(self, character_id: str) -> Optional[Dict]:
        """获取人物设定"""
        results = self.characters_collection.get(ids=[character_id])
        if results and results["documents"]:
            return json.loads(results["documents"][0])
        return None
    
    async def get_all_characters(self, project_id: str) -> List[Dict]:
        """获取项目所有人物"""
        results = self.characters_collection.get(
            where={"project_id": project_id}
        )
        return [json.loads(doc) for doc in results["documents"]] if results else []

    async def update_character(self, character_id: str, character_data: Dict):
        """更新人物设定"""
        existing = self.characters_collection.get(ids=[character_id])
        if not existing.get("documents"):
            return

        current = json.loads(existing["documents"][0])
        merged = {**current, **character_data, "id": character_id}
        metadata = existing.get("metadatas", [{}])[0] if existing.get("metadatas") else {}

        self.characters_collection.upsert(
            ids=[character_id],
            documents=[json.dumps(merged, ensure_ascii=False)],
            metadatas=[metadata],
        )

    async def delete_character(self, character_id: str):
        """删除人物设定"""
        self.characters_collection.delete(ids=[character_id])
    
    async def get_characters_in_scene(self, chapter_id: str) -> List[Dict]:
        """获取某场景中的人物及其当前状态"""
        if self.neo4j_driver is None:
            return []
        async with self.neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (ch:Chapter {id: $chapter_id})-[:FEATURES]->(c:Character)
                MATCH (c)-[:HAS_STATUS]->(s:CharacterStatus)
                WHERE s.chapter_id = $chapter_id
                RETURN c.id as id, c.name as name, s.data as status
            """, chapter_id=chapter_id)
            return [record.data() async for record in result]
    
    async def update_character_status(
        self, character_id: str, chapter_id: str, status_data: Dict
    ):
        """更新人物在某章末尾的状态快照"""
        if self.neo4j_driver is None:
            return
        async with self.neo4j_driver.session() as session:
            await session.run("""
                MATCH (c:Character {id: $character_id})
                MERGE (s:CharacterStatus {character_id: $character_id, chapter_id: $chapter_id})
                SET s.data = $data, s.updated_at = datetime()
                MERGE (c)-[:HAS_STATUS]->(s)
            """, character_id=character_id, chapter_id=chapter_id,
                data=json.dumps(status_data, ensure_ascii=False))
    
    async def get_relationship(self, char_a_id: str, char_b_id: str) -> Optional[Dict]:
        """获取两个角色之间的关系"""
        if self.neo4j_driver is None:
            return None
        async with self.neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (a:Character {id: $char_a_id})-[r:RELATES_TO]-(b:Character {id: $char_b_id})
                RETURN r.type as type, r.data as data
            """, char_a_id=char_a_id, char_b_id=char_b_id)
            record = await result.single()
            if record:
                return {
                    "type": record["type"],
                    "data": json.loads(record["data"]) if record["data"] else {}
                }
        return None
    
    async def update_relationship(
        self, char_a_id: str, char_b_id: str, 
        relationship_type: str, relationship_data: Dict
    ):
        """更新人物关系"""
        if self.neo4j_driver is None:
            return
        async with self.neo4j_driver.session() as session:
            await session.run("""
                MATCH (a:Character {id: $char_a_id})
                MATCH (b:Character {id: $char_b_id})
                MERGE (a)-[r:RELATES_TO {type: $rel_type}]-(b)
                SET r.data = $data, r.updated_at = datetime()
            """, char_a_id=char_a_id, char_b_id=char_b_id,
                rel_type=relationship_type,
                data=json.dumps(relationship_data, ensure_ascii=False))
    
    # ========== 情节相关 ==========
    
    async def save_foreshadowing(self, project_id: str, foreshadowing_data: Dict) -> str:
        """保存伏笔"""
        fs_id = f"fs_{datetime.now().timestamp()}"
        
        self.foreshadowings_collection.add(
            ids=[fs_id],
            documents=[json.dumps(foreshadowing_data, ensure_ascii=False)],
            metadatas=[{
                "project_id": project_id,
                "status": foreshadowing_data.get("status", "active"),
                "plant_chapter": foreshadowing_data.get("plant_chapter", ""),
                "reveal_chapter": foreshadowing_data.get("final_reveal_chapter", ""),
            }]
        )
        return fs_id
    
    async def get_pending_foreshadowings(self, project_id: str) -> List[Dict]:
        """获取待回收的伏笔"""
        results = self.foreshadowings_collection.get(
            where={"$and": [{"project_id": {"$eq": project_id}}, {"status": {"$eq": "active"}}]}
        )
        return [json.loads(doc) for doc in results["documents"]] if results else []
    
    async def get_project_outline(self, project_id: str) -> Optional[Dict]:
        """获取项目大纲"""
        if self.neo4j_driver is None:
            return None
        if self.neo4j_driver is None:
            return []
        async with self.neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (p:Project {id: $project_id})-[:HAS_OUTLINE]->(o:Outline)
                RETURN o.data as data
            """, project_id=project_id)
            record = await result.single()
            if record:
                return json.loads(record["data"])
        return None
    
    async def get_timeline(self, project_id: str) -> List[Dict]:
        """获取项目时间线"""
        if self.neo4j_driver is None:
            return []
        async with self.neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (e:Event {project_id: $project_id})
                RETURN e ORDER BY e.timestamp
            """, project_id=project_id)
            return [record.data() async for record in result]
    
    # ========== 世界设定相关 ==========
    
    async def save_world_setting(self, project_id: str, setting_data: Dict) -> str:
        """保存世界设定"""
        setting_id = setting_data.get("id") or f"ws_{datetime.now().timestamp()}"

        self.world_settings_collection.upsert(
            ids=[setting_id],
            documents=[json.dumps(setting_data, ensure_ascii=False)],
            metadatas=[{
                "project_id": project_id,
                "category": setting_data.get("category", ""),
                "name": setting_data.get("name", ""),
            }]
        )
        return setting_id

    async def update_world_setting(self, setting_id: str, setting_data: Dict):
        """更新世界设定"""
        existing = self.world_settings_collection.get(ids=[setting_id])
        if not existing.get("documents"):
            return

        current = json.loads(existing["documents"][0])
        merged = {**current, **setting_data, "id": setting_id}
        metadata = existing.get("metadatas", [{}])[0] if existing.get("metadatas") else {}

        self.world_settings_collection.upsert(
            ids=[setting_id],
            documents=[json.dumps(merged, ensure_ascii=False)],
            metadatas=[metadata],
        )

    async def delete_world_setting(self, setting_id: str):
        """删除世界设定"""
        self.world_settings_collection.delete(ids=[setting_id])
    
    async def get_all_world_settings(self, project_id: str) -> List[Dict]:
        """获取所有世界设定"""
        results = self.world_settings_collection.get(
            where={"project_id": project_id}
        )
        return [json.loads(doc) for doc in results["documents"]] if results else []
    
    async def search_world_settings(self, project_id: str, query: str) -> List[Dict]:
        """搜索世界设定"""
        results = self.world_settings_collection.query(
            query_texts=[query],
            where={"project_id": project_id},
            n_results=5,
        )
        if results and results["documents"]:
            return [json.loads(doc) for doc in results["documents"][0]]
        return []
    
    # ========== 综合查询 ==========
    
    async def get_relevant_context(
        self,
        project_id: str,
        element: str,
        focus_characters: List[str] = None,
        current_chapter: str = None,
    ) -> Dict:
        """获取与当前上下文相关的所有信息"""
        context = {}
        
        if element in ["character", "dialogue", "emotion"]:
            context["characters"] = await self.get_all_characters(project_id)
            if focus_characters:
                context["focus_character_details"] = []
                for char_id in focus_characters:
                    char = await self.get_character(char_id)
                    if char:
                        context["focus_character_details"].append(char)
        
        if element in ["plot", "emotion", "rhythm"]:
            context["outline"] = await self.get_project_outline(project_id)
            context["pending_foreshadowings"] = await self.get_pending_foreshadowings(project_id)
        
        if element in ["world", "dialogue"]:
            context["world_settings"] = await self.get_all_world_settings(project_id)
        
        if current_chapter:
            context["current_chapter"] = await self.get_chapter(current_chapter)
            context["characters_in_scene"] = await self.get_characters_in_scene(current_chapter)
        
        return context
    
    async def get_chapter(self, chapter_id: str) -> Optional[Dict]:
        """获取章节内容"""
        results = self.chapters_collection.get(ids=[chapter_id])
        if results and results["documents"]:
            return json.loads(results["documents"][0])
        return None
    
    async def get_all_chapters(self, project_id: str) -> List[Dict]:
        """获取项目所有章节"""
        results = self.chapters_collection.get(
            where={"project_id": project_id}
        )
        if results and results["documents"]:
            return [json.loads(doc) for doc in results["documents"]]
        return []

    async def get_all_plots(self, project_id: str) -> List[Dict]:
        """获取项目所有情节"""
        results = self.plots_collection.get(
            where={"project_id": project_id}
        )
        if results and results["documents"]:
            return [json.loads(doc) for doc in results["documents"]]
        return []

    async def get_project_metadata(self, project_id: str) -> Optional[Dict]:
        """获取项目元数据"""
        if self.neo4j_driver is None:
            return None
        async with self.neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (p:Project {id: $project_id})
                RETURN p.data as data
            """, project_id=project_id)
            record = await result.single()
            if record:
                return json.loads(record["data"])
        return None

    async def get_recent_chapters(self, project_id: str, limit: int = 3) -> List[Dict]:
        """获取最近章节"""
        results = self.chapters_collection.get(
            where={"project_id": project_id},
            # 按更新时间排序
        )
        if results and results["documents"]:
            chapters = [json.loads(doc) for doc in results["documents"]]
            chapters.sort(key=lambda x: x.get("updated_at", ""), reverse=True)
            return chapters[:limit]
        return []
    
    async def get_project_summary(self, project_id: str) -> Dict:
        """获取项目摘要"""
        characters = await self.get_all_characters(project_id)
        pending_fs = await self.get_pending_foreshadowings(project_id)
        outline = await self.get_project_outline(project_id)
        
        return {
            "character_count": len(characters),
            "character_names": [c.get("name") for c in characters],
            "pending_foreshadowings_count": len(pending_fs),
            "total_chapters": len(outline.get("volumes", [])) if outline else 0,
        }
    
    async def get_element_health(self, project_id: str) -> Dict:
        """获取各要素健康度（可从历史分析数据中获取）"""
        # 这里简化实现，实际可以存储每次分析的评分
        return {
            "character": 85,
            "plot": 78,
            "world": 90,
            "theme": 65,
            "emotion": 58,
            "rhythm": 82,
            "dialogue": 76,
            "language": 88,
        }