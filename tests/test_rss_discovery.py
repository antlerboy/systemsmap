import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import collect

class RssDiscoveryTests(unittest.TestCase):
    def test_namespaced_content_and_cdata_keep_links_for_review(self):
        feed="""<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item>
        <title>Systems workshop 2026</title><link>https://stream.syscoi.com/example/</link>
        <description><![CDATA[<p>Details below.</p>]]></description>
        <content:encoded><![CDATA[<p><a href="https://example.org/event?x=1&amp;y=2">Details</a>
        <a href="https://example.org/event?x=1&amp;y=2">Same event</a></p>]]></content:encoded>
        </item></channel></rss>"""
        before=list(collect.DISCOVERED)
        try:
            collect.DISCOVERED.clear()
            events=collect.parse_discovery_feed(feed,{'id':'syscoi'},'https://stream.syscoi.com/feed/')
            self.assertEqual(events,[])
            self.assertEqual(len(collect.DISCOVERED),1)
            self.assertEqual(collect.DISCOVERED[0]['url'],'https://example.org/event?x=1&y=2')
            self.assertEqual(collect.DISCOVERED[0]['foundOn'],'https://stream.syscoi.com/example/')
            self.assertEqual(collect.DISCOVERED[0]['reviewStatus'],'date_and_organiser_check_required')
        finally:
            collect.DISCOVERED[:]=before

    def test_excerpt_without_external_links_keeps_public_post_for_review(self):
        feed="""<rss><channel><item>
        <title>Teaching Meaning</title>
        <link>https://stream.syscoi.com/2026/11/16/teaching-meaning/</link>
        <description><![CDATA[The guest is speaking at the SCiO UK Virtual conference.]]></description>
        </item><item><title>Research paper (2026)</title>
        <link>https://stream.syscoi.com/research/</link>
        <description><![CDATA[A paper about regulation.]]></description>
        </item></channel></rss>"""
        before=list(collect.DISCOVERED)
        try:
            collect.DISCOVERED.clear()
            events=collect.parse_discovery_feed(feed,{'id':'syscoi'},'https://stream.syscoi.com/feed/')
            self.assertEqual(events,[])
            self.assertEqual(len(collect.DISCOVERED),1)
            self.assertEqual(collect.DISCOVERED[0]['url'],'https://stream.syscoi.com/2026/11/16/teaching-meaning/')
            self.assertEqual(collect.DISCOVERED[0]['reviewStatus'],'date_and_organiser_check_required')
        finally:
            collect.DISCOVERED[:]=before

if __name__=='__main__':unittest.main()
