import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import names
import office

CAST = [{"name": n, "art": n.lower()} for n in ("Aki", "Bo", "Cy")]


def chat(*agents, state="working", id="s1", title="A chat"):
    rows = [{"id": i, "state": s, "since": k, "last": k, "act": "Thinking", "title": f"task {i}", "lead": not k} for k, (i, s) in enumerate(agents)]
    return {"id": id, "title": title, "state": state, "agents": rows}


class NamesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = office.open_db(self.tmp.name)
        self.addCleanup(self.db.close)
        self.names = names.Names(self.db, CAST, ())

    def dress(self, *agents, **more):
        c = chat(*agents, **more)
        self.names.dress([c])
        return {a["id"]: a for a in c["agents"]}

    def test_never_the_same_picture_twice_at_a_desk(self):
        for k in range(30):
            got = self.dress(*((f"{x}{k}", "working") for x in "abc"))
            self.assertEqual(len({m["art"] for m in got.values()}), 3)
            self.assertFalse(any(m["temp"] for m in got.values()))

    def test_no_name_is_ever_given_twice(self):
        seen = {}
        for k in range(40):
            got = self.dress(*((f"{x}{k}", "working") for x in "abcde"))
            seen.update({i: a["name"] for i, a in got.items()})
        self.assertEqual(len(set(seen.values())), 200)
        self.assertEqual({seen[f"{x}0"] for x in "abcde"} >= {"Aki", "Bo", "Cy"}, True)

    def test_everyone_gets_a_turn_before_a_name_comes_back(self):
        got = [self.dress((x, "working"))[x]["name"] for x in "abcdef"]
        self.assertEqual(sorted(got[:3]), ["Aki", "Bo", "Cy"])
        self.assertEqual(got[3:], [f"{n} 2" for n in got[:3]])

    def test_mascots_with_poses_go_first(self):
        self.names = names.Names(self.db, [*CAST, {"name": "Di", "art": "di", "poses": True}], ())
        got = self.dress(("a", "working"), ("b", "working"))
        self.assertEqual((got["a"]["art"], got["a"]["poses"], got["b"]["poses"]), ("di", True, False))

    def test_extras_are_recolored_but_have_their_own_name(self):
        got = self.dress(*((x, "working") for x in "abcde"))
        self.assertEqual([got[x]["temp"] for x in "abcde"], [0, 0, 0, 1, 1])
        self.assertTrue(all(got[x]["hue"] for x in "de"))
        self.assertEqual(len({a["name"] for a in got.values()}), 5)

    def test_kept_for_good_also_across_restarts(self):
        first = self.dress(("a", "working"), ("b", "working"), ("c", "working"))
        self.names = names.Names(self.db, CAST, ())
        now = self.dress(("a", "working"), ("b", "done"), ("c", "working"), ("d", "working"))
        self.assertEqual([now[x]["name"] for x in "abc"], [first[x]["name"] for x in "abc"])
        self.assertEqual((now["d"]["art"], now["d"]["temp"], now["d"]["name"]), (first["b"]["art"], 0, first["b"]["name"] + " 2"))

    def test_back_at_work_while_its_mascot_is_in_use(self):
        first = self.dress(("a", "working"), ("b", "idle"), ("c", "idle"))
        self.dress(("a", "done"), ("b", "idle"), ("c", "idle"), ("d", "working"))
        got = self.dress(("a", "working"), ("b", "idle"), ("c", "idle"), ("d", "working"))
        self.assertEqual((got["a"]["name"], got["a"]["temp"]), (first["a"]["name"], 1))
        self.assertEqual((got["d"]["name"], got["d"]["temp"]), (first["a"]["name"] + " 2", 0))  # who sits there isn't moved
        self.assertEqual(self.dress(("a", "working"), ("b", "idle"), ("c", "idle"), ("d", "done"))["a"]["temp"], 0)

    def test_named_before_it_shows_up(self):
        name = self.names.name("z")
        self.assertEqual(self.names.name("z"), name)
        got = self.dress(("a", "working"), ("b", "working"))
        self.assertNotIn(name, [a["name"] for a in got.values()])
        got = self.dress(("a", "working"), ("b", "working"), ("z", "working"))
        self.assertEqual((got["z"]["name"], got["z"]["temp"]), (name, 0))

    def test_names_from_before_numbers(self):
        self.db.execute("drop table mascots")
        self.db.execute("create table mascots (id text primary key, name text, art text, temp int, hue int)")
        self.db.executemany("insert into mascots values (?, ?, ?, 0, 0)", [("a", "Aki", "aki"), ("b", "Bo", "bo"), ("c", "Aki", "aki")])
        for _ in range(2):  # and again after a restart
            self.names = names.Names(self.db, CAST, ())
            self.assertEqual([self.names.name(x) for x in "abc"], ["Aki", "Bo", "Aki 2"])
        self.assertEqual(self.names.name("d"), "Cy")

    def test_closed_chats_hold_no_mascot(self):
        shut, busy = chat(("x", "failed"), state="closed"), chat(("a", "working"), ("b", "working"), ("c", "working"))
        self.names.dress([shut, busy])
        self.assertEqual([a["temp"] for a in busy["agents"]], [0, 0, 0])

    def test_find(self):
        self.names = names.Names(self.db, CAST[:2], ())
        old = chat(("a", "closed"), ("b", "done"), state="closed", id="s0", title="Old chat")
        self.names.dress([old])
        now = chat(("c", "working"), ("d", "working"), ("b", "done"), title="New chat")
        self.names.dress([old, now])
        by = {a["id"]: a["name"] for c in (old, now) for a in c["agents"]}
        find = lambda ask: ([r["id"] for r in self.names.find(ask, [old, now])[0]], self.names.find(ask, [old, now])[1])
        base = by["a"]
        later = next(i for i in "cd" if by[i] == f"{base} 2")
        self.assertEqual(find(f" {base.upper()} "), ([later], [base]))  # the one at work, not the first of that name
        self.assertEqual(find(f"{base} 2")[0], [later])
        self.assertEqual(find(f"{base} 1")[0], ["a"])
        self.assertEqual(find("TASK d")[0], ["d"])
        self.assertEqual(sorted(find("")[0]), ["c", "d"])
        self.assertEqual(find("nobody"), ([], []))
        self.names.dress([old])
        self.assertEqual([r["id"] for r in self.names.find(base, [old])[0]], ["a"])  # nobody at work, so the latest one
        row = self.names.find(by["d"], [old, now])[0][0]
        self.assertEqual((row["chat"], row["chat_id"], row["boss"], row["here"]), ("New chat", "s1", by["c"], True))

    def test_second_names(self):
        self.names = names.Names(self.db, CAST[:1], ("Bun", "Fig", "Oat"))
        got = [self.dress((x, "working"))[x]["name"] for x in "abcde"]
        self.assertEqual(sorted(got[:3]), ["Aki Bun", "Aki Fig", "Aki Oat"])
        self.assertEqual(got[3:], ["Aki 4", "Aki 5"])  # none left
        self.names = names.Names(self.db, CAST[:1], ("Bun", "Fig", "Oat"))
        self.assertEqual([self.names.name(x) for x in "abcde"], got)

    def test_second_names_differ_between_mascots_too(self):
        self.names = names.Names(self.db, CAST, ("Bun", "Fig", "Oat"))
        got = self.dress(*((x, "working") for x in "abc"))
        self.assertEqual(len({a["name"].split()[1] for a in got.values()}), 3)

    def test_old_names_stay_when_second_names_arrive(self):
        old = [self.names.name(x) for x in "abcd"]
        self.db.execute("alter table mascots drop column word")
        self.names = names.Names(self.db, CAST, ("Bun",))
        self.assertEqual([self.names.name(x) for x in "abcd"], old)
        self.assertTrue(self.names.name("e").endswith(" Bun"))

    def test_find_by_second_name(self):
        self.names = names.Names(self.db, CAST[:1], ("Bun", "Fig"))
        c = chat(("a", "done"), ("b", "working"))
        self.names.dress([c])
        by = {a["id"]: a["name"] for a in c["agents"]}
        find = lambda ask: [r["id"] for r in self.names.find(ask, [c])[0]]
        self.assertEqual((find("aki"), find(by["a"].lower()), find(by["a"].split()[1]), find("Aki 1")), (["b"], ["a"], ["a"], []))

    def test_the_word_list(self):
        with open(os.path.join(office.APP, "cast/cast.json"), encoding="utf-8") as f:
            cast = {m["name"] for m in json.load(f)}
        self.assertEqual(len(set(names.WORDS)), len(names.WORDS))
        self.assertGreaterEqual(len(set(names.WORDS) - cast), 250)
        for w in names.WORDS:
            self.assertRegex(w, r"^[A-Z][a-z]{1,7}$")

    def test_every_picture_exists(self):
        with open(os.path.join(office.APP, "cast/cast.json"), encoding="utf-8") as f:
            cast = json.load(f)
        self.assertEqual(len({m["art"] for m in cast}), len(cast))
        for m in cast:
            for end in [f"-{p}" for p in ("typing", "thinking", "handup", "worried", "cheering", "running")] if m.get("poses") else [""]:
                self.assertTrue(os.path.exists(f"{office.WEB}/img/{m['art']}{end}.webp"), m["art"] + end)


if __name__ == "__main__":
    unittest.main()
