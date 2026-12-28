"""기여 정책 API"""

from flask_restx import Namespace, Resource, fields

from app.api.request_reader import json_body, read_documents, services

policy_ns = Namespace("policy", description="AI로 만든 기여에 대한 정책")

document_model = policy_ns.model(
    "Document",
    {"path": fields.String(required=True), "content": fields.String(required=True)},
)
policy_request = policy_ns.model(
    "PolicyRequest",
    {"documents": fields.List(fields.Nested(document_model), required=True)},
)


@policy_ns.route("")
class Policy(Resource):
    @policy_ns.expect(policy_request)
    def post(self):
        """기여 문서에서 AI로 만든 기여를 받는지 읽고 근거가 된 원문을 돌려준다."""
        return services().policies.read(read_documents(json_body()))
